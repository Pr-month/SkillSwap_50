import { Job, Worker } from 'bullmq';
import { TQueueConfig } from '../config/queue.config';
import { EmailWorkerService } from './email-worker.service';
import { MailDeliveryService } from './mail-delivery.service';
import type { EmailJobData } from './mail.types';

jest.mock('bullmq', () => ({
  Worker: jest.fn(),
}));

interface WorkerMockInstance {
  on: jest.Mock;
  close: jest.Mock;
}

const WorkerMock = Worker as unknown as jest.Mock;

const config = (overrides: Partial<TQueueConfig> = {}): TQueueConfig => ({
  enabled: true,
  name: 'email-test',
  connection: { host: 'localhost', port: 6379, db: 0 },
  attempts: 3,
  backoffMs: 1000,
  concurrency: 2,
  removeOnComplete: { age: 60, count: 100 },
  removeOnFail: { age: 120, count: 100 },
  ...overrides,
});

const job = (data: Partial<EmailJobData> = {}): Job<EmailJobData> =>
  ({
    id: 'job-1',
    data: {
      to: 'user@example.com',
      subject: 'Тема',
      text: 'Текст письма',
      ...data,
    },
  }) as Job<EmailJobData>;

describe('EmailWorkerService', () => {
  let workerInstance: WorkerMockInstance;
  let send: jest.Mock;
  let delivery: MailDeliveryService;

  beforeEach(() => {
    jest.clearAllMocks();
    workerInstance = {
      on: jest.fn(),
      close: jest.fn().mockResolvedValue(undefined),
    };
    WorkerMock.mockImplementation(() => workerInstance);
    send = jest.fn().mockResolvedValue(undefined);
    delivery = { send } as unknown as MailDeliveryService;
  });

  it('не запускает Worker при выключенной очереди', () => {
    const service = new EmailWorkerService(
      config({ enabled: false }),
      delivery,
    );

    service.onModuleInit();

    expect(WorkerMock).not.toHaveBeenCalled();
  });

  it('запускает Worker с нужной очередью и concurrency', () => {
    const service = new EmailWorkerService(config(), delivery);

    service.onModuleInit();

    expect(WorkerMock).toHaveBeenCalledWith(
      'email-test',
      expect.any(Function),
      expect.objectContaining({
        connection: { host: 'localhost', port: 6379, db: 0 },
        concurrency: 2,
      }),
    );
    expect(workerInstance.on).toHaveBeenCalledWith(
      'completed',
      expect.any(Function),
    );
    expect(workerInstance.on).toHaveBeenCalledWith(
      'failed',
      expect.any(Function),
    );
    expect(workerInstance.on).toHaveBeenCalledWith(
      'error',
      expect.any(Function),
    );
  });

  it('отправляет письмо из данных задачи', async () => {
    const service = new EmailWorkerService(config(), delivery);
    const serviceJob = job();

    await expect(service.handle(serviceJob)).resolves.toEqual({
      to: 'user@example.com',
    });
    expect(send).toHaveBeenCalledWith('user@example.com', {
      subject: 'Тема',
      text: 'Текст письма',
    });
  });

  it.each([{ to: '' }, { subject: '' }, { text: '   ' }])(
    'не отправляет письмо с некорректными данными %j',
    async (data) => {
      const service = new EmailWorkerService(config(), delivery);

      await expect(service.handle(job(data))).rejects.toThrow(
        'Некорректные данные',
      );
      expect(send).not.toHaveBeenCalled();
    },
  );

  it('закрывает Worker при остановке приложения', async () => {
    const service = new EmailWorkerService(config(), delivery);
    service.onModuleInit();

    await service.onModuleDestroy();

    expect(workerInstance.close).toHaveBeenCalledTimes(1);
  });
});
