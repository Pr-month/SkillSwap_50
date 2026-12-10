import type { Response } from 'express';
import type { TYandexOAuthConfig } from '../config/yandex-oauth.config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import type { YandexAuthRequest } from './auth.types';

describe('AuthController (Yandex OAuth)', () => {
  const loginWithOAuth = jest.fn();
  const authService = { loginWithOAuth } as unknown as AuthService;
  const config: TYandexOAuthConfig = {
    clientID: 'client-id',
    clientSecret: 'client-secret',
    callbackURL: 'http://localhost:3000/auth/yandex/callback',
    frontendURL: 'http://localhost:5173',
  };
  const controller = new AuthController(authService, config);

  beforeEach(() => jest.clearAllMocks());

  it('перенаправляет на фронтенд с access и refresh токенами', async () => {
    loginWithOAuth.mockResolvedValueOnce({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
    const redirect = jest.fn();
    const response = { redirect } as unknown as Response;
    const request = { user: { id: 1 } } as unknown as YandexAuthRequest;

    await controller.yandexCallback(request, response);

    expect(loginWithOAuth).toHaveBeenCalledWith(request.user);
    expect(redirect).toHaveBeenCalledWith(
      'http://localhost:5173/oauth/callback?accessToken=access-token&refreshToken=refresh-token',
    );
  });
});
