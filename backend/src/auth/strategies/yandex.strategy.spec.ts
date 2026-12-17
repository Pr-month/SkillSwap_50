import type { Profile } from 'passport-yandex';
import type { TYandexOAuthConfig } from '../../config/yandex-oauth.config';
import type { User } from '../../users/entities/user.entity';
import { AuthService } from '../auth.service';
import { OAuthProvider } from '../oauth.enums';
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
    emails: [{ value: ' Ivan@Example.com ' }],
    photos: [{ value: 'https://avatars.yandex.net/get-yapic/1/islands-200' }],
    ...overrides,
  });

  beforeEach(() => jest.clearAllMocks());

  it('передаёт профиль Яндекса в сервис', async () => {
    const user = { id: 1 } as User;
    validateYandexUser.mockResolvedValueOnce({
      status: 'authenticated',
      user,
    });

    await expect(
      strategy.validate('access-token', 'refresh-token', profile()),
    ).resolves.toEqual({ status: 'authenticated', user });

    expect(validateYandexUser).toHaveBeenCalledWith({
      provider: OAuthProvider.YANDEX,
      providerId: '42',
      email: 'Ivan@Example.com',
      name: 'Иван',
      avatar: 'https://avatars.yandex.net/get-yapic/1/islands-200',
    });
  });

  it('не требует email, если у Яндекса его нет', async () => {
    validateYandexUser.mockResolvedValueOnce({
      status: 'link_required',
      provider: OAuthProvider.YANDEX,
      email: 'test@example.com',
      linkToken: 'link-token',
    });

    await strategy.validate(
      'access-token',
      'refresh-token',
      profile({ emails: [] }),
    );

    expect(validateYandexUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: undefined }),
    );
  });
});
