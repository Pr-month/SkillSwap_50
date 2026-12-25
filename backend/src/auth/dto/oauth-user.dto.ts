import { OAuthProvider } from '../oauth.enums';

/** Данные профиля, полученные от провайдера OAuth. */
export class OAuthUserDto {
  provider!: OAuthProvider;

  providerId!: string;

  email?: string;

  name?: string;

  avatar?: string | null;
}
