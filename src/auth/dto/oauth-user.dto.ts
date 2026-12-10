/** Данные профиля, полученные от провайдера OAuth. */
export class OAuthUserDto {
  provider!: 'yandex';

  providerId!: string;

  email?: string;

  name?: string;

  avatar?: string | null;
}
