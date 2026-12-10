import { ConfigType, registerAs } from '@nestjs/config';

export const yandexOAuthConfig = registerAs('yandex-oauth', () => ({
  clientID: process.env.YANDEX_CLIENT_ID?.trim() ?? '',
  clientSecret: process.env.YANDEX_CLIENT_SECRET?.trim() ?? '',
  callbackURL:
    process.env.YANDEX_CALLBACK_URL?.trim() ||
    `http://localhost:${process.env.PORT ?? 3000}/auth/yandex/callback`,
  frontendURL: process.env.FRONTEND_URL?.trim() || 'http://localhost:3000',
}));

export type TYandexOAuthConfig = ConfigType<typeof yandexOAuthConfig>;
