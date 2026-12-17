import { EmailQueueService } from './email-queue.service';
import { MailDeliveryService } from './mail-delivery.service';
import { MailService } from './mail.service';

describe('MailService', () => {
  const enqueue = jest.fn<
    Promise<string>,
    Parameters<EmailQueueService['enqueue']>
  >();
  const send = jest.fn<
    Promise<void>,
    Parameters<MailDeliveryService['send']>
  >();
  const queue = { enabled: true, enqueue } as unknown as EmailQueueService;
  const delivery = { send } as unknown as MailDeliveryService;
  let service: MailService;

  beforeEach(() => {
    jest.clearAllMocks();
    enqueue.mockResolvedValue('job-1');
    send.mockResolvedValue(undefined);
    service = new MailService(queue, delivery);
  });

  it('ставит письмо в BullMQ, когда очередь доступна', async () => {
    const result = await service.sendUserNotification(
      'user@example.com',
      { subject: 'Тема', text: 'Текст' },
      { jobId: 'registration-confirmation-1' },
    );

    expect(result).toBe('queued');
    expect(enqueue).toHaveBeenCalledWith(
      { to: 'user@example.com', subject: 'Тема', text: 'Текст' },
      { jobId: 'registration-confirmation-1' },
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('отправляет письмо напрямую, если очередь выключена', async () => {
    const directService = new MailService(
      { enabled: false } as EmailQueueService,
      delivery,
    );

    const result = await directService.sendUserNotification(
      'user@example.com',
      { subject: 'Тема', text: 'Текст' },
    );

    expect(result).toBe('sent-direct');
    expect(enqueue).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith('user@example.com', {
      subject: 'Тема',
      text: 'Текст',
    });
  });

  it('падает обратно на прямую отправку, если Redis недоступен', async () => {
    enqueue.mockRejectedValueOnce(new Error('Redis is down'));

    const result = await service.sendUserNotification('user@example.com', {
      subject: 'Тема',
      text: 'Текст',
    });

    expect(result).toBe('sent-direct');
    expect(send).toHaveBeenCalledWith('user@example.com', {
      subject: 'Тема',
      text: 'Текст',
    });
  });

  it('формирует письмо-подтверждение регистрации с идемпотентным jobId', async () => {
    const result = await service.sendRegistrationConfirmation({
      id: 7,
      name: 'Анна',
      email: 'anna@example.com',
    });

    expect(result).toBe('queued');
    expect(enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'anna@example.com',
        subject: 'Добро пожаловать в SkillSwap',
        text: expect.stringContaining('регистрация') as unknown,
      }),
      { jobId: 'registration-confirmation-7' },
    );
  });

  it('формирует письмо о новой заявке', async () => {
    await service.sendNewRequestNotification({
      requestId: 12,
      receiver: { id: 2, name: 'Борис', email: 'boris@example.com' },
      senderName: 'Анна',
      offeredSkillTitle: 'Гитара',
      requestedSkillTitle: 'Английский',
    });

    expect(enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'boris@example.com',
        subject: 'Новая заявка на обмен навыками',
        text: expect.stringContaining('Анна') as unknown,
      }),
      { jobId: 'request-12-new' },
    );
  });

  it.each([
    ['accepted', 'Заявка на обмен принята'],
    ['rejected', 'Заявка на обмен отклонена'],
  ] as const)(
    'формирует письмо о статусе заявки: %s',
    async (status, subject) => {
      await service.sendRequestStatusNotification({
        requestId: 12,
        sender: { id: 1, name: 'Анна', email: 'anna@example.com' },
        receiverName: 'Борис',
        status,
        offeredSkillTitle: 'Гитара',
        requestedSkillTitle: 'Английский',
      });

      expect(enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'anna@example.com',
          subject,
        }),
        { jobId: `request-12-${status}` },
      );
    },
  );
});
