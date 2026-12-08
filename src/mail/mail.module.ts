import { Module } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { mailConfig } from '../config/mail.config';
import { queueConfig } from '../config/queue.config';
import { EmailQueueService } from './email-queue.service';
import { EmailWorkerService } from './email-worker.service';
import { MailDeliveryService } from './mail-delivery.service';
import { MAIL_OPTIONS, MAIL_TRANSPORTER } from './mail.constants';
import { MailService } from './mail.service';
import type { MailDeliveryOptions } from './mail.types';

@Module({
  imports: [
    ConfigModule.forFeature(mailConfig),
    ConfigModule.forFeature(queueConfig),
  ],
  providers: [
    {
      provide: MAIL_OPTIONS,
      inject: [mailConfig.KEY],
      useFactory: (
        config: ConfigType<typeof mailConfig>,
      ): MailDeliveryOptions => ({
        enabled: config.enabled,
        from: config.from,
      }),
    },
    {
      provide: MAIL_TRANSPORTER,
      inject: [mailConfig.KEY],
      // Транспорт не подключается к SMTP до первой отправки, поэтому
      // приложение стартует без доступного почтового сервера.
      useFactory: (config: ConfigType<typeof mailConfig>): Transporter =>
        createTransport({
          host: config.host,
          port: config.port,
          secure: config.secure,
          ...(config.auth.user ? { auth: config.auth } : {}),
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 30_000,
        }),
    },
    MailDeliveryService,
    EmailQueueService,
    EmailWorkerService,
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
