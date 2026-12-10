import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import type { TYandexOAuthConfig } from '../../config/yandex-oauth.config';
import { YandexAuthGuard } from './yandex-auth.guard';

describe('YandexAuthGuard', () => {
  const config: TYandexOAuthConfig = {
    clientID: 'client-id',
    clientSecret: 'client-secret',
    callbackURL: 'http://localhost:3000/auth/yandex/callback',
    frontendURL: 'http://localhost:3000',
  };
  const context = {} as ExecutionContext;

  it('запускает passport, если OAuth настроен', () => {
    const guard = new YandexAuthGuard(config);

    expect(guard.canActivate(context)).toBe(true);
  });

  it.each([
    { clientID: '', clientSecret: 'client-secret' },
    { clientID: 'client-id', clientSecret: '' },
  ])('возвращает 503 без ключей: %j', (credentials) => {
    const guard = new YandexAuthGuard({ ...config, ...credentials });

    expect(() => guard.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });
});
