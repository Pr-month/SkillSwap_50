import { Module } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { mailConfig } from '../config/mail.config';
import type { TMailConfig } from '../config/mail.config';
import { MAIL_OPTIONS, MAIL_TRANSPORTER } from './mail.constants';
import { MailService } from './mail.service';
import type { MailDeliveryOptions } from './mail.types';

@Module({
  providers: [
    {
      provide: MAIL_OPTIONS,
      inject: [mailConfig.KEY],
      useFactory: (config: TMailConfig): MailDeliveryOptions => ({
        enabled: config.enabled,
        from: config.defaults.from,
      }),
    },
    {
      provide: MAIL_TRANSPORTER,
      inject: [mailConfig.KEY],
      // Транспорт создаётся лениво и не ходит в сеть до первой отправки,
      // поэтому приложение поднимается и без реальных SMTP-доступов.
      useFactory: (config: TMailConfig): Transporter =>
        createTransport(config.transport),
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
