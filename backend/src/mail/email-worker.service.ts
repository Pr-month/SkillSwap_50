import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { queueConfig, TQueueConfig } from '../config/queue.config';
import { MailDeliveryService } from './mail-delivery.service';
import type { EmailJobData } from './mail.types';

/**
 * Consumer очереди. В учебном проекте Worker работает в том же процессе,
 * что и API, но является отдельным классом и может быть вынесен в отдельный
 * процесс без изменения producer-а.
 */
@Injectable()
export class EmailWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailWorkerService.name);
  private worker?: Worker<EmailJobData>;

  constructor(
    @Inject(queueConfig.KEY)
    private readonly config: TQueueConfig,
    private readonly mailDelivery: MailDeliveryService,
  ) {}

  onModuleInit(): void {
    if (!this.config.enabled) {
      return;
    }

    this.worker = new Worker<EmailJobData>(
      this.config.name,
      (job) => this.handle(job),
      {
        connection: this.config.connection,
        concurrency: this.config.concurrency,
      },
    );

    this.worker.on('completed', (job) => {
      this.logger.log(`Задача ${job.id} выполнена`);
    });

    this.worker.on('failed', (job, error) => {
      this.logger.warn(
        `Задача ${job?.id ?? 'unknown'} не выполнена: ${error.message}`,
      );
    });

    this.worker.on('error', (error: Error) => {
      this.logger.error(`Ошибка Worker: ${error.message}`);
    });

    this.logger.log(
      `Worker очереди "${this.config.name}" запущен (concurrency=${this.config.concurrency})`,
    );
  }

  /** Вынесен в отдельный метод, чтобы его можно было тестировать без Redis. */
  async handle(job: Job<EmailJobData>): Promise<{ to: string }> {
    const { to, subject, text } = job.data;

    if (!to?.trim() || !subject?.trim() || !text?.trim()) {
      throw new Error('Некорректные данные задачи отправки письма');
    }

    await this.mailDelivery.send(to, { subject, text });

    return { to };
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.worker) {
      return;
    }

    try {
      await this.worker.close();
    } catch (error) {
      this.logger.error(
        `Не удалось остановить Worker: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
