import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { queueConfig, TQueueConfig } from '../config/queue.config';
import { SEND_EMAIL_JOB } from './mail.constants';
import type { EmailJobData, EnqueueEmailOptions } from './mail.types';

/**
 * Producer очереди писем. HTTP-запрос только добавляет задачу в Redis
 * и не ждёт SMTP. Саму отправку выполняет EmailWorkerService.
 */
@Injectable()
export class EmailQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(EmailQueueService.name);
  private readonly queue?: Queue<EmailJobData>;

  constructor(
    @Inject(queueConfig.KEY)
    private readonly config: TQueueConfig,
  ) {
    if (!config.enabled) {
      this.logger.debug(
        'BullMQ выключен (QUEUE_ENABLED=false / Redis не настроен)',
      );
      return;
    }

    this.queue = new Queue<EmailJobData>(config.name, {
      connection: {
        ...config.connection,
        // Не держим HTTP-запрос, если Redis успел стать недоступным:
        // MailService поймает ошибку и отправит письмо напрямую.
        enableOfflineQueue: false,
        connectTimeout: 2000,
      },
      defaultJobOptions: {
        attempts: config.attempts,
        backoff: { type: 'exponential', delay: config.backoffMs },
        removeOnComplete: config.removeOnComplete,
        removeOnFail: config.removeOnFail,
      },
    });

    this.queue.on('error', (error: Error) => {
      this.logger.error(`Ошибка соединения с Redis: ${error.message}`);
    });
  }

  get enabled(): boolean {
    return this.queue !== undefined;
  }

  async enqueue(
    data: EmailJobData,
    options: EnqueueEmailOptions = {},
  ): Promise<string> {
    if (!this.queue) {
      throw new Error('Очередь писем выключена');
    }

    const job = await this.queue.add(SEND_EMAIL_JOB, data, {
      ...(options.jobId ? { jobId: options.jobId } : {}),
    });

    this.logger.log(
      `Письмо "${data.subject}" добавлено в очередь (jobId=${job.id ?? 'unknown'})`,
    );

    return job.id ?? '';
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.queue) {
      return;
    }

    try {
      await this.queue.close();
    } catch (error) {
      this.logger.error(
        `Не удалось закрыть очередь: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
