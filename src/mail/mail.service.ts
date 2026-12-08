import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Transporter } from 'nodemailer';
import { MAIL_OPTIONS, MAIL_TRANSPORTER } from './mail.constants';
import type {
  MailDeliveryOptions,
  MailNotificationPayload,
} from './mail.types';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(MAIL_TRANSPORTER)
    private readonly transporter: Transporter,
    @Inject(MAIL_OPTIONS)
    private readonly options: MailDeliveryOptions,
  ) {}

  /**
   * Отправляет пользователю письмо с готовыми темой и текстом.
   * Если отправка выключена (MAIL_ENABLED=false), письмо только логируется.
   * Ошибки SMTP пробрасываются вызывающему коду.
   */
  async sendUserNotification(
    email: string,
    payload: MailNotificationPayload,
  ): Promise<void> {
    if (!this.options.enabled) {
      this.logger.debug(
        `Отправка писем выключена (MAIL_ENABLED=false), пропускаем "${payload.subject}"`,
      );
      return;
    }

    try {
      await this.transporter.sendMail({
        from: this.options.from,
        to: email,
        subject: payload.subject,
        text: payload.message,
      });
    } catch (error) {
      this.logger.error(
        `Не удалось отправить письмо "${payload.subject}": ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw error;
    }
  }
}
