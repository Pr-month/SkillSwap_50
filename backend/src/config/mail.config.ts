import { ConfigType, registerAs } from '@nestjs/config';

const DEFAULT_MAIL_PORT = 465;

export interface MailConfig {
  /**
   * Реальная SMTP-отправка включается отдельно. По умолчанию письма
   * только логируются, чтобы приложение и тесты работали без почтового сервера.
   */
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
  from: string;
}

const parseBoolean = (
  value: string | undefined,
  fallback: boolean,
): boolean => {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  return value.trim().toLowerCase() === 'true';
};

const parsePort = (value: string | undefined): number => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    return DEFAULT_MAIL_PORT;
  }
  return parsed;
};

export const mailConfig = registerAs('MAIL_CONFIG', (): MailConfig => {
  const port = parsePort(process.env.MAIL_PORT);

  return {
    enabled: parseBoolean(process.env.MAIL_ENABLED, false),
    host: process.env.MAIL_HOST?.trim() || 'smtp.example.com',
    port,
    // Порт 465 обычно работает через SSL, 587 — через STARTTLS.
    secure: parseBoolean(process.env.MAIL_SECURE, port === DEFAULT_MAIL_PORT),
    auth: {
      user: process.env.MAIL_USER?.trim() || '',
      pass: process.env.MAIL_PASSWORD || '',
    },
    from: process.env.MAIL_FROM?.trim() || '"No Reply" <noreply@example.com>',
  };
});

export type TMailConfig = ConfigType<typeof mailConfig>;
