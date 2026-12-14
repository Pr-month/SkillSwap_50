import {
  ExecutionContext,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  TYandexOAuthConfig,
  yandexOAuthConfig,
} from '../../config/yandex-oauth.config';

@Injectable()
export class YandexAuthGuard extends AuthGuard('yandex') {
  constructor(
    @Inject(yandexOAuthConfig.KEY)
    private readonly config: TYandexOAuthConfig,
  ) {
    super();
  }

  canActivate(context: ExecutionContext) {
    if (!this.config.clientID || !this.config.clientSecret) {
      throw new ServiceUnavailableException(
        'Вход через Яндекс не настроен: задайте YANDEX_CLIENT_ID и YANDEX_CLIENT_SECRET',
      );
    }

    return super.canActivate(context);
  }
}
