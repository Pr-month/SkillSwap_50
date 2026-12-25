import type { Response } from 'express';
import type { TYandexOAuthConfig } from '../config/yandex-oauth.config';
import type { User } from '../users/entities/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import type { AuthRequest, YandexAuthRequest } from './auth.types';
import { OAuthProvider } from './oauth.enums';

describe('AuthController OAuth', () => {
  const loginWithOAuth = jest.fn();
  const linkOAuthAccount = jest.fn();
  const authService = {
    loginWithOAuth,
    linkOAuthAccount,
  } as unknown as AuthService;
  const config: TYandexOAuthConfig = {
    clientID: 'client-id',
    clientSecret: 'client-secret',
    callbackURL: 'http://localhost:3000/auth/yandex/callback',
    frontendURL: 'http://localhost:5173',
  };
  const controller = new AuthController(authService, config);

  beforeEach(() => jest.clearAllMocks());

  it('перенаправляет на фронтенд с access и refresh токенами', async () => {
    const user = { id: 1 } as User;
    loginWithOAuth.mockResolvedValueOnce({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
    const redirect = jest.fn();
    const response = { redirect } as unknown as Response;
    const request = {
      user: { status: 'authenticated', user },
    } as unknown as YandexAuthRequest;

    await controller.yandexCallback(request, response);

    expect(loginWithOAuth).toHaveBeenCalledWith(user);
    expect(redirect).toHaveBeenCalledWith(
      'http://localhost:5173/oauth/callback?accessToken=access-token&refreshToken=refresh-token',
    );
  });

  it('перенаправляет на подтверждение привязки, если email занят', async () => {
    const redirect = jest.fn();
    const response = { redirect } as unknown as Response;
    const request = {
      user: {
        status: 'link_required',
        provider: OAuthProvider.YANDEX,
        email: 'existing@example.com',
        linkToken: 'link-token',
      },
    } as unknown as YandexAuthRequest;

    await controller.yandexCallback(request, response);

    expect(loginWithOAuth).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith(
      'http://localhost:5173/oauth/callback?error=oauth_account_link_required&provider=yandex&email=existing%40example.com&linkToken=link-token',
    );
  });

  it('привязывает OAuth-аккаунт по linkToken', async () => {
    linkOAuthAccount.mockResolvedValueOnce({
      linked: true,
      provider: OAuthProvider.YANDEX,
    });
    const request = { user: { sub: 5 } } as unknown as AuthRequest;

    await expect(
      controller.linkOAuthAccount(request, { linkToken: 'link-token' }),
    ).resolves.toEqual({
      linked: true,
      provider: OAuthProvider.YANDEX,
    });

    expect(linkOAuthAccount).toHaveBeenCalledWith(5, 'link-token');
  });
});
