import { registerAs, ConfigType } from '@nestjs/config';

export interface MailTransportOptions {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

export interface MailConfig {
  /**
   * Отправка писем включена. По умолчанию выключена, чтобы приложение
   * запускалось и тесты проходили без SMTP-доступов.
   */
  enabled: boolean;
  transport: MailTransportOptions;
  defaults: {
    from: string;
  };
}

const DEFAULT_PORT = 465;

export const mailConfig = registerAs('MAIL_CONFIG', (): MailConfig => {
  const port = Number(process.env.MAIL_PORT) || DEFAULT_PORT;
  const secure = process.env.MAIL_SECURE
    ? process.env.MAIL_SECURE === 'true'
    : port === DEFAULT_PORT;

  return {
    enabled: process.env.MAIL_ENABLED === 'true',
    transport: {
      host: process.env.MAIL_HOST || 'smtp.example.com',
      port,
      // Порт 465 работает через SSL, остальные — через STARTTLS.
      secure,
      auth: {
        user: process.env.MAIL_USER || '',
        pass: process.env.MAIL_PASSWORD || '',
      },
    },
    defaults: {
      from: process.env.MAIL_FROM || '"No Reply" <noreply@example.com>',
    },
  };
});

export type TMailConfig = ConfigType<typeof mailConfig>;
