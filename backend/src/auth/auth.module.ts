import { Module } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import jwtConfig from '../config/jwt.config';
import { yandexOAuthConfig } from '../config/yandex-oauth.config';
import { AccessTokenGuard } from './access-token.guard';
import { AccessTokenStrategy } from './access-token.strategy';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';

import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { MailModule } from '../mail/mail.module';
import { YandexAuthGuard } from './guards/yandex-auth.guard';
import { YandexStrategy } from './strategies/yandex.strategy';

@Module({
  imports: [
    ConfigModule.forFeature(jwtConfig),
    ConfigModule.forFeature(yandexOAuthConfig),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule.forFeature(jwtConfig)],
      inject: [jwtConfig.KEY],
      useFactory: (config: ConfigType<typeof jwtConfig>): JwtModuleOptions => ({
        secret: config.accessSecret,
        signOptions: {
          expiresIn: config.accessExpiresIn,
        },
      }),
    }),
    UsersModule,
    MailModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AccessTokenGuard,
    AccessTokenStrategy,
    JwtRefreshGuard,
    YandexAuthGuard,
    YandexStrategy,
  ],
  exports: [AccessTokenGuard],
})
export class AuthModule {}
