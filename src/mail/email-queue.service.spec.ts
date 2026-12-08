import { Queue } from 'bullmq';
import { TQueueConfig } from '../config/queue.config';
import { EmailQueueService } from './email-queue.service';

jest.mock('bullmq', () => ({
  Queue: jest.fn(),
}));

interface QueueMockInstance {
  add: jest.Mock;
  on: jest.Mock;
  close: jest.Mock;
}

const QueueMock = Queue as unknown as jest.Mock;

const config = (overrides: Partial<TQueueConfig> = {}): TQueueConfig => ({
  enabled: true,
  name: 'email-test',
  connection: { host: 'localhost', port: 6379, db: 0 },
  attempts: 3,
  backoffMs: 1000,
  concurrency: 1,
  removeOnComplete: { age: 60, count: 100 },
  removeOnFail: { age: 120, count: 100 },
  ...overrides,
});

describe('EmailQueueService', () => {
  let queueInstance: QueueMockInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    queueInstance = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
      on: jest.fn(),
      close: jest.fn().mockResolvedValue(undefined),
    };
    QueueMock.mockImplementation(() => queueInstance);
  });

  it('не создаёт соединение с Redis, если очередь выключена', async () => {
    const service = new EmailQueueService(config({ enabled: false }));

    expect(QueueMock).not.toHaveBeenCalled();
    expect(service.enabled).toBe(false);
    await expect(
      service.enqueue({ to: 'a@b.c', subject: 's', text: 't' }),
    ).rejects.toThrow('выключена');
  });

  it('создаёт очередь с настройками повторов и таймаутами', () => {
    new EmailQueueService(config());

    expect(QueueMock).toHaveBeenCalledWith('email-test', expect.any(Object));
    const [, options] = QueueMock.mock.calls[0] as [
      string,
      {
        connection: Record<string, unknown>;
        defaultJobOptions: Record<string, unknown>;
      },
    ];
    expect(options.connection).toEqual({
      host: 'localhost',
      port: 6379,
      db: 0,
      enableOfflineQueue: false,
      connectTimeout: 2000,
    });
    expect(options.defaultJobOptions).toEqual({
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: { age: 60, count: 100 },
      removeOnFail: { age: 120, count: 100 },
    });
    expect(queueInstance.on).toHaveBeenCalledWith(
      'error',
      expect.any(Function),
    );
  });

  it('добавляет задачу с jobId и возвращает идентификатор', async () => {
    const service = new EmailQueueService(config());

    await expect(
      service.enqueue(
        { to: 'a@b.c', subject: 'Тема', text: 'Текст' },
        { jobId: 'registration-1' },
      ),
    ).resolves.toBe('job-1');

    expect(queueInstance.add).toHaveBeenCalledWith(
      'send-email',
      { to: 'a@b.c', subject: 'Тема', text: 'Текст' },
      { jobId: 'registration-1' },
    );
  });

  it('закрывает очередь при остановке приложения', async () => {
    const service = new EmailQueueService(config());

    await service.onModuleDestroy();

    expect(queueInstance.close).toHaveBeenCalledTimes(1);
  });
});
