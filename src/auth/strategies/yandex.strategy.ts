import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-yandex';
import {
  TYandexOAuthConfig,
  yandexOAuthConfig,
} from '../../config/yandex-oauth.config';
import { User } from '../../users/entities/user.entity';
import { AuthService } from '../auth.service';
import { YandexOAuthStateStore } from './yandex-oauth-state.store';

/**
 * passport-yandex@0.0.5 не позволяет создать стратегию без clientID,
 * поэтому для окружений без OAuth-ключей используем заглушку.
 * Реальные запросы отсекает YandexAuthGuard.
 */
const DISABLED_CLIENT_ID = 'yandex-oauth-not-configured';

@Injectable()
export class YandexStrategy extends PassportStrategy(Strategy, 'yandex') {
  constructor(
    @Inject(yandexOAuthConfig.KEY)
    config: TYandexOAuthConfig,
    private readonly authService: AuthService,
  ) {
    const options = {
      clientID: config.clientID || DISABLED_CLIENT_ID,
      clientSecret: config.clientSecret || DISABLED_CLIENT_ID,
      callbackURL: config.callbackURL,
      state: true,
      store: new YandexOAuthStateStore(),
    };

    super(options);
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): Promise<User> {
    const email = profile.emails?.[0]?.value?.trim().toLowerCase();

    if (!email) {
      throw new UnauthorizedException(
        'Яндекс не вернул email. Разрешите приложению доступ к почте.',
      );
    }

    return this.authService.validateYandexUser({
      provider: 'yandex',
      providerId: profile.id,
      email,
      name: profile.displayName,
      avatar: profile.photos?.[0]?.value ?? null,
    });
  }
}
