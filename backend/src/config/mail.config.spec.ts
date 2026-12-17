import { mailConfig } from './mail.config';

const MANAGED_KEYS = [
  'MAIL_ENABLED',
  'MAIL_HOST',
  'MAIL_PORT',
  'MAIL_SECURE',
  'MAIL_USER',
  'MAIL_PASSWORD',
  'MAIL_FROM',
] as const;

describe('mailConfig', () => {
  const original = new Map<string, string | undefined>();

  beforeAll(() => {
    for (const key of MANAGED_KEYS) {
      original.set(key, process.env[key]);
    }
  });

  beforeEach(() => {
    for (const key of MANAGED_KEYS) {
      delete process.env[key];
    }
  });

  afterAll(() => {
    for (const key of MANAGED_KEYS) {
      const value = original.get(key);
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('по умолчанию выключен и использует SMTP-заглушку', () => {
    const config = mailConfig();

    expect(config).toEqual({
      enabled: false,
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      auth: { user: '', pass: '' },
      from: '"No Reply" <noreply@example.com>',
    });
  });

  it('читает настройки SMTP из окружения', () => {
    process.env.MAIL_ENABLED = 'true';
    process.env.MAIL_HOST = '127.0.0.1';
    process.env.MAIL_PORT = '1025';
    process.env.MAIL_SECURE = 'false';
    process.env.MAIL_USER = 'robot';
    process.env.MAIL_PASSWORD = 'secret';
    process.env.MAIL_FROM = 'SkillSwap <no-reply@example.com>';

    expect(mailConfig()).toEqual({
      enabled: true,
      host: '127.0.0.1',
      port: 1025,
      secure: false,
      auth: { user: 'robot', pass: 'secret' },
      from: 'SkillSwap <no-reply@example.com>',
    });
  });

  it('включает SSL для порта 465 и отключает для 587', () => {
    process.env.MAIL_PORT = '465';
    expect(mailConfig().secure).toBe(true);

    process.env.MAIL_PORT = '587';
    expect(mailConfig().secure).toBe(false);
  });

  it('подставляет значения по умолчанию при некорректном порте', () => {
    process.env.MAIL_PORT = '70000';

    expect(mailConfig().port).toBe(465);
  });
});
