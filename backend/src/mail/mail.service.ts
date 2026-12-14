import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Transporter } from 'nodemailer';
import { MAIL_OPTIONS, MAIL_TRANSPORTER } from './mail.constants';
import type {
  MailDeliveryOptions,
  MailNotificationPayload,
} from './mail.types';

/** Сколько ждём ответа SMTP при проверке на старте. */
const VERIFY_TIMEOUT_MS = 5000;

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(MAIL_TRANSPORTER)
    private readonly transporter: Transporter,
    @Inject(MAIL_OPTIONS)
    private readonly options: MailDeliveryOptions,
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
        `Не удалось проверить SMTP-соединение: ${MailService.errorMessage(error)}. Приложение продолжит работу.`,
      );
    }
  }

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

    await this.transporter.sendMail({
      from: this.options.from,
      to: email,
      subject: payload.subject,
      text: payload.message,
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
