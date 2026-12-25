import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { RegisterDto } from './dto/register.dto';
import type { AuthRequest, YandexAuthRequest } from './auth.types';
import { AccessTokenGuard } from './access-token.guard';
import { JwtRefreshGuard, RefreshRequest } from './guards/jwt-refresh.guard';
import { YandexAuthGuard } from './guards/yandex-auth.guard';
import {
  ApiLinkOAuthAccount,
  ApiLogin,
  ApiLogout,
  ApiRefresh,
  ApiRegister,
  ApiYandexCallback,
  ApiYandexLogin,
} from './auth.swagger';
import {
  TYandexOAuthConfig,
  yandexOAuthConfig,
} from '../config/yandex-oauth.config';
import { LinkOAuthAccountDto } from './dto/link-oauth-account.dto';
import { OAUTH_ERROR_ACCOUNT_LINK_REQUIRED } from './oauth.types';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(yandexOAuthConfig.KEY)
    private readonly yandexConfig: TYandexOAuthConfig,
  ) {}

  @Post('register')
  @ApiRegister()
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiLogin()
  login(@Body() dto: LoginDto): Promise<LoginResponseDto> {
    return this.authService.login(dto);
  }

  @Get('yandex/login')
  @UseGuards(YandexAuthGuard)
  @ApiYandexLogin()
  yandexLogin(): void {
    // Passport сам перенаправляет пользователя на страницу авторизации Яндекса.
  }

  @Get('yandex/callback')
  @UseGuards(YandexAuthGuard)
  @ApiYandexCallback()
  async yandexCallback(
    @Req() req: YandexAuthRequest,
    @Res() res: Response,
  ): Promise<void> {
    const result = req.user;
    const redirectURL = new URL(
      '/oauth/callback',
      this.yandexConfig.frontendURL,
    );

    if (result.status === 'link_required') {
      redirectURL.searchParams.set('error', OAUTH_ERROR_ACCOUNT_LINK_REQUIRED);
      redirectURL.searchParams.set('provider', result.provider);
      redirectURL.searchParams.set('email', result.email);
      redirectURL.searchParams.set('linkToken', result.linkToken);

      res.redirect(redirectURL.toString());
      return;
    }

    const tokens = await this.authService.loginWithOAuth(result.user);
    redirectURL.searchParams.set('accessToken', tokens.accessToken);
    redirectURL.searchParams.set('refreshToken', tokens.refreshToken);

    res.redirect(redirectURL.toString());
  }

  @Post('oauth/link')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  @ApiLinkOAuthAccount()
  linkOAuthAccount(@Req() req: AuthRequest, @Body() dto: LinkOAuthAccountDto) {
    return this.authService.linkOAuthAccount(req.user.sub, dto.linkToken);
  }

  @Post('logout')
  @UseGuards(AccessTokenGuard)
  @ApiLogout()
  async logout(@Req() req: AuthRequest) {
    return this.authService.logout(req.user.sub);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtRefreshGuard)
  @ApiRefresh()
  refresh(@Req() req: RefreshRequest) {
    return this.authService.refresh(req.refreshUserId!, req.refreshToken!);
  }
}
