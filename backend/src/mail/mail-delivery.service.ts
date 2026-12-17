import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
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
/** Сколько ждём ответа SMTP при проверке на старте. */
const VERIFY_TIMEOUT_MS = 5000;

@Injectable()
export class MailDeliveryService implements OnModuleInit {
  private readonly logger = new Logger(MailDeliveryService.name);

  constructor(
    @Inject(MAIL_OPTIONS)
    private readonly options: MailDeliveryOptions,
    @Inject(MAIL_TRANSPORTER)
    private readonly transporter: Transporter,
  ) {}

  /**
   * Проверяет SMTP-соединение при старте, если отправка включена.
   * Ошибка проверки не роняет приложение: письма продолжат пытаться
   * отправляться, а причина попадёт в лог.
   */
  async onModuleInit(): Promise<void> {
    if (!this.options.enabled) {
      this.logger.debug(
        'Отправка писем выключена (MAIL_ENABLED=false), SMTP не проверяем',
      );
      return;
    }

    try {
      await this.verifyConnection();
      this.logger.log('SMTP-соединение проверено, письма можно отправлять');
    } catch (error) {
      this.logger.error(
        `Не удалось проверить SMTP-соединение: ${MailDeliveryService.errorMessage(error)}. Приложение продолжит работу.`,
      );
    }
  }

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

  private async verifyConnection(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      await Promise.race([
        this.transporter.verify(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () =>
              reject(new Error(`SMTP не ответил за ${VERIFY_TIMEOUT_MS} мс`)),
            VERIFY_TIMEOUT_MS,
          );
        }),
      ]);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  private static errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
