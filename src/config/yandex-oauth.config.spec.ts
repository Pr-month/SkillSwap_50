import { yandexOAuthConfig } from './yandex-oauth.config';

describe('yandexOAuthConfig', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('читает настройки OAuth из окружения', () => {
    process.env.YANDEX_CLIENT_ID = ' client-id ';
    process.env.YANDEX_CLIENT_SECRET = ' client-secret ';
    process.env.YANDEX_CALLBACK_URL =
      'https://api.example.com/auth/yandex/callback';
    process.env.FRONTEND_URL = 'https://example.com';

    expect(yandexOAuthConfig()).toEqual({
      clientID: 'client-id',
      clientSecret: 'client-secret',
      callbackURL: 'https://api.example.com/auth/yandex/callback',
      frontendURL: 'https://example.com',
    });
  });

  it('использует локальные значения по умолчанию', () => {
    delete process.env.YANDEX_CLIENT_ID;
    delete process.env.YANDEX_CLIENT_SECRET;
    delete process.env.YANDEX_CALLBACK_URL;
    delete process.env.FRONTEND_URL;
    delete process.env.PORT;

    expect(yandexOAuthConfig()).toEqual({
      clientID: '',
      clientSecret: '',
      callbackURL: 'http://localhost:3000/auth/yandex/callback',
      frontendURL: 'http://localhost:3000',
    });
  });
});
