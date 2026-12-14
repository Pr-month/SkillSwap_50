import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Transporter } from 'nodemailer';
import { MAIL_OPTIONS, MAIL_TRANSPORTER } from './mail.constants';
import type {
  MailDeliveryOptions,
  MailNotificationPayload,
} from './mail.types';

/**
 * Непосредственная отправка письма через SMTP.
 * Ошибки пробрасываются Worker-у, чтобы BullMQ мог повторить задачу.
 */
@Injectable()
export class MailDeliveryService {
  private readonly logger = new Logger(MailDeliveryService.name);

  constructor(
    @Inject(MAIL_OPTIONS)
    private readonly options: MailDeliveryOptions,
    @Inject(MAIL_TRANSPORTER)
    private readonly transporter: Transporter,
  ) {}

  async send(to: string, payload: MailNotificationPayload): Promise<void> {
    if (!this.options.enabled) {
      this.logger.debug(
        `MAIL_ENABLED=false: письмо "${payload.subject}" для ${to} не отправлено`,
      );
      return;
    }

    await this.transporter.sendMail({
      from: this.options.from,
      to,
      subject: payload.subject,
      text: payload.text,
    });
  }
}
