import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RequestService } from './request.service';
import { RequestStatus } from './request.enums';
import { Request } from './entities/request.entity';
import { Skill } from '../skills/entities/skill.entity';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { MailService } from '../mail/mail.service';

describe('RequestService', () => {
  let service: RequestService;

  const requestsRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    remove: jest.fn(),
  };
  const skillsRepository = { findOne: jest.fn() };
  const notificationsGateway = { notifyUser: jest.fn() };
  const mailService = { sendUserNotification: jest.fn() };

  const sender = { id: 1, name: 'Алиса', email: 'alice@example.com' };
  const receiver = { id: 2, name: 'Боб', email: 'bob@example.com' };
  const requestId = 10;

  const fullRequest = {
    id: requestId,
    status: RequestStatus.PENDING,
    isRead: false,
    sender,
    receiver,
    offeredSkill: { id: 100, title: 'Гитара' },
    requestedSkill: { id: 200, title: 'Английский' },
  };

  const flushAsync = (): Promise<void> =>
    new Promise<void>((resolve) => {
      setImmediate(resolve);
    });

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RequestService,
        { provide: getRepositoryToken(Request), useValue: requestsRepository },
        { provide: getRepositoryToken(Skill), useValue: skillsRepository },
        { provide: NotificationsGateway, useValue: notificationsGateway },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get<RequestService>(RequestService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    beforeEach(() => {
      skillsRepository.findOne
        .mockResolvedValueOnce({ id: 100, title: 'Гитара', owner: sender })
        .mockResolvedValueOnce({
          id: 200,
          title: 'Английский',
          owner: receiver,
        });
      requestsRepository.create.mockReturnValue({ id: requestId });
      requestsRepository.save.mockResolvedValue({ id: requestId });
      requestsRepository.findOne.mockResolvedValue(fullRequest);
      mailService.sendUserNotification.mockResolvedValue(undefined);
    });

    it('отправляет письмо получателю заявки', async () => {
      await service.create(sender.id, {
        offeredSkillId: 100,
        requestedSkillId: 200,
      });
      await flushAsync();

      expect(mailService.sendUserNotification).toHaveBeenCalledWith(
        receiver.email,
        expect.objectContaining({ subject: 'Новая заявка на обмен навыками' }),
      );
    });

    it('не ломает создание заявки, если письмо не отправилось', async () => {
      const errorSpy = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation();
      mailService.sendUserNotification.mockRejectedValue(
        new Error('SMTP is down'),
      );

      await expect(
        service.create(sender.id, {
          offeredSkillId: 100,
          requestedSkillId: 200,
        }),
      ).resolves.toBeDefined();
      await flushAsync();

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining(`по заявке #${requestId}`),
      );
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('SMTP is down'),
      );
      errorSpy.mockRestore();
    });
  });

  describe('updateStatus', () => {
    beforeEach(() => {
      requestsRepository.findOne.mockResolvedValue({ ...fullRequest });
      requestsRepository.save.mockImplementation((request: Request) =>
        Promise.resolve(request),
      );
      mailService.sendUserNotification.mockResolvedValue(undefined);
    });

    it('отправляет письмо отправителю при принятии заявки', async () => {
      await service.updateStatus(
        receiver.id,
        requestId,
        RequestStatus.ACCEPTED,
      );
      await flushAsync();

      expect(mailService.sendUserNotification).toHaveBeenCalledWith(
        sender.email,
        expect.objectContaining({
          subject: 'Заявка на обмен принята',
        }),
      );
    });

    it('отправляет письмо отправителю при отклонении заявки', async () => {
      await service.updateStatus(
        receiver.id,
        requestId,
        RequestStatus.REJECTED,
      );
      await flushAsync();

      expect(mailService.sendUserNotification).toHaveBeenCalledWith(
        sender.email,
        expect.objectContaining({
          subject: 'Заявка на обмен отклонена',
        }),
      );
    });
  });
});
