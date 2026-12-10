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
    const tokens = await this.authService.loginWithOAuth(req.user);
    const redirectURL = new URL(
      '/oauth/callback',
      this.yandexConfig.frontendURL,
    );
    redirectURL.searchParams.set('accessToken', tokens.accessToken);
    redirectURL.searchParams.set('refreshToken', tokens.refreshToken);

    res.redirect(redirectURL.toString());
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
