import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Request } from './entities/request.entity';
import { Skill } from '../skills/entities/skill.entity';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { MailService } from '../mail/mail.service';
import { RequestService } from './request.service';
import { RequestStatus } from './request.enums';

describe('RequestService', () => {
  const requestsRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    remove: jest.fn(),
  };
  const skillsRepository = { findOne: jest.fn() };
  const notificationsGateway = { notifyUser: jest.fn() };
  const mailService = {
    sendNewRequestNotification: jest.fn(),
    sendRequestStatusNotification: jest.fn(),
  };
  let service: RequestService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mailService.sendNewRequestNotification.mockResolvedValue('queued');
    mailService.sendRequestStatusNotification.mockResolvedValue('queued');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RequestService,
        {
          provide: getRepositoryToken(Request),
          useValue: requestsRepository,
        },
        {
          provide: getRepositoryToken(Skill),
          useValue: skillsRepository,
        },
        {
          provide: NotificationsGateway,
          useValue: notificationsGateway,
        },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get(RequestService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('создаёт заявку, уведомляет получателя и ставит письмо в очередь', async () => {
    const sender = {
      id: 10,
      name: 'Анна',
      email: 'anna@example.com',
    };
    const receiver = {
      id: 20,
      name: 'Борис',
      email: 'boris@example.com',
    };
    const offeredSkill = {
      id: 1,
      title: 'Гитара',
      owner: sender,
    };
    const requestedSkill = {
      id: 2,
      title: 'Английский',
      owner: receiver,
    };
    const savedRequest = {
      id: 5,
      sender,
      receiver,
      offeredSkill,
      requestedSkill,
      status: RequestStatus.PENDING,
      isRead: false,
    } as Request;

    skillsRepository.findOne
      .mockResolvedValueOnce(offeredSkill)
      .mockResolvedValueOnce(requestedSkill);
    requestsRepository.create.mockReturnValue(savedRequest);
    requestsRepository.save.mockResolvedValue(savedRequest);
    requestsRepository.findOne.mockResolvedValue(savedRequest);

    await expect(
      service.create(10, { offeredSkillId: 1, requestedSkillId: 2 }),
    ).resolves.toBe(savedRequest);

    expect(requestsRepository.save).toHaveBeenCalledTimes(1);
    expect(notificationsGateway.notifyUser).toHaveBeenCalledWith(
      receiver.id,
      'notificateNewRequest',
      expect.objectContaining({ requestId: savedRequest.id }),
    );
    expect(mailService.sendNewRequestNotification).toHaveBeenCalledWith({
      requestId: 5,
      receiver,
      senderName: 'Анна',
      offeredSkillTitle: 'Гитара',
      requestedSkillTitle: 'Английский',
    });
  });

  it('при принятии заявки уведомляет отправителя и ставит письмо в очередь', async () => {
    const request = {
      id: 5,
      sender: { id: 10, name: 'Анна', email: 'anna@example.com' },
      receiver: { id: 20, name: 'Борис', email: 'boris@example.com' },
      offeredSkill: { title: 'Гитара' },
      requestedSkill: { title: 'Английский' },
      status: RequestStatus.PENDING,
      isRead: false,
    } as Request;
    requestsRepository.findOne.mockResolvedValue(request);
    requestsRepository.save.mockImplementation((entity: Request) =>
      Promise.resolve(entity),
    );

    const result = await service.updateStatus(20, 5, RequestStatus.ACCEPTED);

    expect(result.status).toBe(RequestStatus.ACCEPTED);
    expect(result.isRead).toBe(true);
    expect(notificationsGateway.notifyUser).toHaveBeenCalledWith(
      10,
      'notificateRequestAccepted',
      expect.objectContaining({ requestId: 5 }),
    );
    expect(mailService.sendRequestStatusNotification).toHaveBeenCalledWith({
      requestId: 5,
      sender: request.sender,
      receiverName: 'Борис',
      status: 'accepted',
      offeredSkillTitle: 'Гитара',
      requestedSkillTitle: 'Английский',
    });
  });

  it('запрещает менять чужую входящую заявку', async () => {
    requestsRepository.findOne.mockResolvedValue({
      id: 5,
      receiver: { id: 20 },
      status: RequestStatus.PENDING,
    });

    await expect(
      service.updateStatus(99, 5, RequestStatus.REJECTED),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(requestsRepository.save).not.toHaveBeenCalled();
  });
});
