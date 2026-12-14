import { mailConfig } from './mail.config';

describe('mailConfig', () => {
  const mailEnvKeys = [
    'MAIL_ENABLED',
    'MAIL_HOST',
    'MAIL_PORT',
    'MAIL_SECURE',
    'MAIL_USER',
    'MAIL_PASSWORD',
    'MAIL_FROM',
  ];
  const originalEnv = { ...process.env };

  beforeEach(() => {
    for (const key of mailEnvKeys) {
      delete process.env[key];
    }
  });

  afterAll(() => {
    for (const key of mailEnvKeys) {
      const value = originalEnv[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('возвращает значения по умолчанию', () => {
    const config = mailConfig();

    expect(config.enabled).toBe(false);
    expect(config.transport).toEqual({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      auth: { user: '', pass: '' },
    });
    expect(config.defaults).toEqual({
      from: '"No Reply" <noreply@example.com>',
    });
  });

  it('читает настройки из переменных окружения', () => {
    process.env.MAIL_ENABLED = 'true';
    process.env.MAIL_HOST = 'smtp.yandex.ru';
    process.env.MAIL_PORT = '587';
    process.env.MAIL_USER = 'robot@skillswap.ru';
    process.env.MAIL_PASSWORD = 'secret';
    process.env.MAIL_FROM = 'SkillSwap <robot@skillswap.ru>';

    const config = mailConfig();

    expect(config.enabled).toBe(true);
    expect(config.transport).toEqual({
      host: 'smtp.yandex.ru',
      port: 587,
      secure: false,
      auth: { user: 'robot@skillswap.ru', pass: 'secret' },
    });
    expect(config.defaults).toEqual({
      from: 'SkillSwap <robot@skillswap.ru>',
    });
  });

  it('MAIL_SECURE переопределяет secure, вычисленный по порту', () => {
    process.env.MAIL_PORT = '587';
    process.env.MAIL_SECURE = 'true';

    const config = mailConfig();

    expect(config.transport).toMatchObject({ port: 587, secure: true });
  });
});
