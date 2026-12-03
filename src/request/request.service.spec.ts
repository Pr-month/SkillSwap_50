import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { In } from 'typeorm';
import { Skill } from '../skills/entities/skill.entity';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/users.enums';
import { Request } from './entities/request.entity';
import { RequestStatus } from './request.enums';
import { RequestService } from './request.service';

describe('RequestService', () => {
  const requestsRepository = {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
    save: jest.fn(),
  };
  const skillsRepository = { findOne: jest.fn() };
  const sender = Object.assign(new User(), { id: 1 });
  const receiver = Object.assign(new User(), { id: 2 });
  const offeredSkill = Object.assign(new Skill(), { id: 11, owner: sender });
  const requestedSkill = Object.assign(new Skill(), {
    id: 12,
    owner: receiver,
  });
  const dto = {
    offeredSkillId: offeredSkill.id,
    requestedSkillId: requestedSkill.id,
  };

  let service: RequestService;
  let request: Request;

  beforeEach(async () => {
    jest.resetAllMocks();
    request = Object.assign(new Request(), {
      id: 10,
      sender,
      receiver,
      offeredSkill,
      requestedSkill,
      status: RequestStatus.PENDING,
      isRead: false,
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RequestService,
        { provide: getRepositoryToken(Request), useValue: requestsRepository },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: getRepositoryToken(Skill), useValue: skillsRepository },
      ],
    }).compile();

    service = module.get<RequestService>(RequestService);
  });

  describe('create', () => {
    it('saves an exchange request addressed to the requested skill owner', async () => {
      skillsRepository.findOne
        .mockResolvedValueOnce(offeredSkill)
        .mockResolvedValueOnce(requestedSkill);
      requestsRepository.create.mockReturnValue(request);
      requestsRepository.save.mockResolvedValue(request);

      await expect(service.create(sender.id, dto)).resolves.toBe(request);

      for (const id of [dto.offeredSkillId, dto.requestedSkillId]) {
        expect(skillsRepository.findOne).toHaveBeenCalledWith({
          where: { id },
          relations: { owner: true },
        });
      }
      expect(requestsRepository.create).toHaveBeenCalledWith({
        sender: { id: sender.id },
        receiver,
        offeredSkill,
        requestedSkill,
      });
      expect(requestsRepository.save).toHaveBeenCalledWith(request);
    });

    it('rejects exchanging the same skill before looking up either skill', async () => {
      await expect(
        service.create(sender.id, {
          ...dto,
          requestedSkillId: dto.offeredSkillId,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(skillsRepository.findOne).not.toHaveBeenCalled();
    });

    it.each([
      ['offered', null, requestedSkill],
      ['requested', offeredSkill, null],
    ])('rejects a missing %s skill', async (_missing, offered, requested) => {
      skillsRepository.findOne
        .mockResolvedValueOnce(offered)
        .mockResolvedValueOnce(requested);

      await expect(service.create(sender.id, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(requestsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects offering another user’s skill', async () => {
      skillsRepository.findOne
        .mockResolvedValueOnce(offeredSkill)
        .mockResolvedValueOnce(requestedSkill);

      await expect(service.create(receiver.id, dto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(requestsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects sending an exchange request to oneself', async () => {
      skillsRepository.findOne
        .mockResolvedValueOnce(offeredSkill)
        .mockResolvedValueOnce({ ...requestedSkill, owner: sender });

      await expect(service.create(sender.id, dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(requestsRepository.save).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['findIncoming', 'receiver', 'sender'],
    ['findOutgoing', 'sender', 'receiver'],
  ] as const)(
    '%s loads active requests and the other participant, newest first',
    async (method, participant, relation) => {
      const results = [request];
      requestsRepository.find.mockResolvedValue(results);

      await expect(service[method](receiver.id)).resolves.toBe(results);
      expect(requestsRepository.find).toHaveBeenCalledWith({
        where: {
          [participant]: { id: receiver.id },
          status: In([RequestStatus.PENDING, RequestStatus.IN_PROGRESS]),
        },
        relations: {
          [relation]: true,
          offeredSkill: true,
          requestedSkill: true,
        },
        order: { createdAt: 'DESC' },
      });
    },
  );

  describe('updateStatus', () => {
    it.each([RequestStatus.ACCEPTED, RequestStatus.REJECTED])(
      'lets the receiver set the status to %s and marks the request as read',
      async (status) => {
        requestsRepository.findOne.mockResolvedValue(request);
        requestsRepository.save.mockResolvedValue(request);

        await expect(
          service.updateStatus(receiver.id, request.id, status),
        ).resolves.toEqual({ ...request, status, isRead: true });
        expect(requestsRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({ id: request.id, status, isRead: true }),
        );
      },
    );

    it('rejects a missing request', async () => {
      requestsRepository.findOne.mockResolvedValue(null);

      await expect(
        service.updateStatus(receiver.id, request.id, RequestStatus.ACCEPTED),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(requestsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects a status change from the sender', async () => {
      requestsRepository.findOne.mockResolvedValue(request);

      await expect(
        service.updateStatus(sender.id, request.id, RequestStatus.ACCEPTED),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(requestsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects changing the status of a request that is no longer pending', async () => {
      request.status = RequestStatus.ACCEPTED;
      requestsRepository.findOne.mockResolvedValue(request);

      await expect(
        service.updateStatus(receiver.id, request.id, RequestStatus.REJECTED),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(requestsRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it.each([
      ['sender', sender.id, UserRole.USER],
      ['admin', receiver.id, UserRole.ADMIN],
    ])('lets the %s delete the request', async (_actor, userId, role) => {
      requestsRepository.findOne.mockResolvedValue(request);
      requestsRepository.remove.mockResolvedValue(request);

      await expect(service.remove(request.id, userId, role)).resolves.toEqual({
        id: request.id,
      });
      expect(requestsRepository.remove).toHaveBeenCalledWith(request);
    });

    it('rejects deleting a missing request', async () => {
      requestsRepository.findOne.mockResolvedValue(null);

      await expect(
        service.remove(request.id, sender.id, UserRole.USER),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(requestsRepository.remove).not.toHaveBeenCalled();
    });

    it('rejects deleting another sender’s request as a regular user', async () => {
      requestsRepository.findOne.mockResolvedValue(request);

      await expect(
        service.remove(request.id, receiver.id, UserRole.USER),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(requestsRepository.remove).not.toHaveBeenCalled();
    });
  });
});
