import { UnauthorizedException } from '@nestjs/common';
import type { Profile } from 'passport-yandex';
import type { TYandexOAuthConfig } from '../../config/yandex-oauth.config';
import type { User } from '../../users/entities/user.entity';
import { AuthService } from '../auth.service';
import { YandexStrategy } from './yandex.strategy';

describe('YandexStrategy', () => {
  const validateYandexUser = jest.fn();
  const authService = { validateYandexUser } as unknown as AuthService;
  const config: TYandexOAuthConfig = {
    clientID: 'client-id',
    clientSecret: 'client-secret',
    callbackURL: 'http://localhost:3000/auth/yandex/callback',
    frontendURL: 'http://localhost:3000',
  };
  const strategy = new YandexStrategy(config, authService);

  const profile = (overrides: Partial<Profile> = {}): Profile => ({
    provider: 'yandex',
    id: '42',
    displayName: 'Иван',
    emails: [{ value: 'Ivan@Example.com' }],
    photos: [{ value: 'https://avatars.yandex.net/get-yapic/1/islands-200' }],
    ...overrides,
  });

  beforeEach(() => jest.clearAllMocks());

  it('передаёт в сервис нормализованный профиль Яндекса', async () => {
    const user = { id: 1 } as User;
    validateYandexUser.mockResolvedValueOnce(user);

    await expect(
      strategy.validate('access-token', 'refresh-token', profile()),
    ).resolves.toBe(user);

    expect(validateYandexUser).toHaveBeenCalledWith({
      provider: 'yandex',
      providerId: '42',
      email: 'ivan@example.com',
      name: 'Иван',
      avatar: 'https://avatars.yandex.net/get-yapic/1/islands-200',
    });
  });

  it('отклоняет вход, если Яндекс не вернул email', async () => {
    await expect(
      strategy.validate(
        'access-token',
        'refresh-token',
        profile({ emails: [] }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(validateYandexUser).not.toHaveBeenCalled();
  });
});
