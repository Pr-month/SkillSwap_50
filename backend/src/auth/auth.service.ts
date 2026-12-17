import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ConfigType } from '@nestjs/config';
import { isEmail } from 'class-validator';
import { UsersService } from '../users/users.service';
import jwtConfig from '../config/jwt.config';
import { RegisterDto } from './dto/register.dto';
import { JwtService } from '@nestjs/jwt';
import { DataSource, QueryFailedError } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { JwtPayload } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { MailService } from '../mail/mail.service';
import { OAuthUserDto } from './dto/oauth-user.dto';
import { OAuthAccount } from './entities/oauth-account.entity';
import { OAuthProvider } from './oauth.enums';
import {
  OAuthLinkPayload,
  OAuthLinkRequiredResult,
  OAuthLoginResult,
  OAUTH_LINK_TOKEN_AUDIENCE,
  OAUTH_LINK_TOKEN_TTL_SECONDS,
} from './oauth.types';

const DUMMY_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8lQ0uJ0Q0uJ0Q0uJ0Q0uJ0Q0uJ0Q0u';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    @Inject(jwtConfig.KEY)
    private readonly jwtSettings: ConfigType<typeof jwtConfig>,
    @Optional()
    private readonly mailService?: MailService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.dataSource.getRepository(User).findOne({
      where: { email: dto.email },
    });

    const isValid = await bcrypt.compare(
      dto.password,
      user?.password ?? DUMMY_HASH,
    );

    if (!user || !isValid) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async register(registerDto: RegisterDto) {
    const email = registerDto.email;
    const oldUser = await this.usersService.findByEmail(email);
    if (oldUser) {
      throw new ConflictException('Пользователь с таким email уже существует');
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    let user: User;

    try {
      user = await this.usersService.create({
        ...registerDto,
        password: hashedPassword,
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException(
          'Пользователь с таким email уже существует',
        );
      }
      throw error;
    }

    const tokens = await this.saveSession(user);
    this.sendRegistrationConfirmation(user);

    const safeUser: Partial<User> = { ...user };
    delete safeUser.password;
    delete safeUser.refreshToken;

    return {
      user: safeUser,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * Вход через OAuth.
   *
   * 1. Привязка (provider, providerId) имеет приоритет над email.
   * 2. Если привязки нет, а email занят — не связываем аккаунты автоматически,
   *    а возвращаем токен для явной привязки после входа по паролю.
   * 3. Если свободен и email, и providerId — создаём пользователя и привязку
   *    в одной транзакции.
   */
  async validateYandexUser(dto: OAuthUserDto): Promise<OAuthLoginResult> {
    const provider = dto.provider;
    const providerId = dto.providerId?.trim() ?? '';

    if (!providerId) {
      throw new UnauthorizedException(
        'OAuth-провайдер не вернул идентификатор пользователя',
      );
    }

    const linkedAccount = await this.findOAuthAccount(provider, providerId);
    if (linkedAccount) {
      // Email из Яндекса мог измениться — локальный email не трогаем.
      return { status: 'authenticated', user: linkedAccount.user };
    }

    const rawEmail = dto.email?.trim().toLowerCase();
    const email = rawEmail && isEmail(rawEmail) ? rawEmail : undefined;

    if (email) {
      const existingUser = await this.usersService.findByEmail(email);
      if (existingUser) {
        return this.createLinkRequiredResult(
          existingUser,
          provider,
          providerId,
          email,
        );
      }
    }

    if (!email) {
      throw new UnauthorizedException('Яндекс не вернул корректный email');
    }

    const password = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    const name = (dto.name?.trim() || email.split('@')[0]).slice(0, 100);

    try {
      const user = await this.dataSource.transaction(async (manager) => {
        const userRepository = manager.getRepository(User);
        const oauthRepository = manager.getRepository(OAuthAccount);

        const savedUser = await userRepository.save(
          userRepository.create({
            name,
            email,
            password,
            avatar: dto.avatar ?? null,
          }),
        );

        await oauthRepository.save(
          oauthRepository.create({
            userId: savedUser.id,
            provider,
            providerId,
          }),
        );

        return savedUser;
      });

      return { status: 'authenticated', user };
    } catch (error) {
      // Параллельный вход мог успеть создать привязку или пользователя.
      if (this.isUniqueViolation(error)) {
        const account = await this.findOAuthAccount(provider, providerId);
        if (account) {
          return { status: 'authenticated', user: account.user };
        }

        const existingUser = await this.usersService.findByEmail(email);
        if (existingUser) {
          return this.createLinkRequiredResult(
            existingUser,
            provider,
            providerId,
            email,
          );
        }
      }

      throw error;
    }
  }

  async linkOAuthAccount(userId: number, linkToken: string) {
    const payload = await this.verifyOAuthLinkToken(linkToken);

    if (payload.sub !== userId) {
      throw new ForbiddenException('Токен привязки выдан другому пользователю');
    }

    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: userId });
    if (!user) {
      throw new UnauthorizedException('Пользователь не найден');
    }

    const oauthRepository = this.dataSource.getRepository(OAuthAccount);
    const existing = await oauthRepository.findOne({
      where: {
        provider: payload.provider,
        providerId: payload.providerId,
      },
    });

    if (existing) {
      if (existing.userId === userId) {
        return { linked: true, provider: payload.provider };
      }

      throw new ConflictException(
        'Этот OAuth-аккаунт уже привязан к другому пользователю',
      );
    }

    try {
      await oauthRepository.insert({
        userId,
        provider: payload.provider,
        providerId: payload.providerId,
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        const account = await oauthRepository.findOne({
          where: {
            provider: payload.provider,
            providerId: payload.providerId,
          },
        });
        if (account?.userId === userId) {
          return { linked: true, provider: payload.provider };
        }

        throw new ConflictException(
          'Этот OAuth-аккаунт уже привязан к другому пользователю',
        );
      }

      throw error;
    }

    return { linked: true, provider: payload.provider };
  }

  loginWithOAuth(user: User) {
    return this.saveSession(user);
  }

  async generateTokens(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.jwtSettings.accessSecret,
      expiresIn: this.jwtSettings.accessExpiresIn,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.jwtSettings.refreshSecret,
      expiresIn: this.jwtSettings.refreshExpiresIn,
      jwtid: randomUUID(),
    });

    return { accessToken, refreshToken };
  }

  async refresh(userId: number, rawRefreshToken: string) {
    const repository = this.dataSource.getRepository(User);
    const user = await repository.findOneBy({ id: userId });
    const storedHash = user?.refreshToken;

    if (!user || !storedHash) {
      throw new UnauthorizedException('Доступ запрещен');
    }

    const matches = storedHash.startsWith('sha256:')
      ? storedHash === this.hashRefreshToken(rawRefreshToken)
      : await bcrypt.compare(rawRefreshToken, storedHash);
    if (!matches) {
      throw new UnauthorizedException('Доступ запрещен');
    }

    const tokens = await this.generateTokens(user);
    const { affected } = await repository.update(
      { id: user.id, refreshToken: storedHash },
      { refreshToken: this.hashRefreshToken(tokens.refreshToken) },
    );
    if (affected !== 1) {
      throw new UnauthorizedException('Доступ запрещен');
    }

    return tokens;
  }

  private hashRefreshToken(token: string): string {
    return 'sha256:' + createHash('sha256').update(token).digest('hex');
  }

  /**
   * Письмо не должно задерживать регистрацию: задача ставится в BullMQ,
   * а ответ пользователю формируется сразу.
   */
  private sendRegistrationConfirmation(user: User): void {
    if (!this.mailService) {
      return;
    }

    void Promise.resolve(
      this.mailService.sendRegistrationConfirmation(user),
    ).catch((error) => {
      this.logger.error(
        `Не удалось отправить письмо о регистрации пользователю ${user.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });
  }

  private async saveSession(user: User) {
    const tokens = await this.generateTokens(user);
    await this.usersService.updateRefreshToken(
      user.id,
      this.hashRefreshToken(tokens.refreshToken),
    );

    return tokens;
  }

  private findOAuthAccount(
    provider: OAuthProvider,
    providerId: string,
  ): Promise<OAuthAccount | null> {
    return this.dataSource.getRepository(OAuthAccount).findOne({
      where: { provider, providerId },
      relations: { user: true },
    });
  }

  private async createLinkRequiredResult(
    user: User,
    provider: OAuthProvider,
    providerId: string,
    email: string,
  ): Promise<OAuthLinkRequiredResult> {
    const linkToken = await this.createOAuthLinkToken(
      user.id,
      provider,
      providerId,
      email,
    );

    return {
      status: 'link_required',
      provider,
      email,
      linkToken,
    };
  }

  private createOAuthLinkToken(
    userId: number,
    provider: OAuthProvider,
    providerId: string,
    email: string,
  ): Promise<string> {
    const payload: OAuthLinkPayload = {
      sub: userId,
      provider,
      providerId,
      email,
      purpose: 'oauth-link',
    };

    return this.jwtService.signAsync(payload, {
      secret: this.jwtSettings.accessSecret,
      expiresIn: OAUTH_LINK_TOKEN_TTL_SECONDS,
      audience: OAUTH_LINK_TOKEN_AUDIENCE,
    });
  }

  private async verifyOAuthLinkToken(token: string): Promise<OAuthLinkPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<OAuthLinkPayload>(
        token,
        {
          secret: this.jwtSettings.accessSecret,
          audience: OAUTH_LINK_TOKEN_AUDIENCE,
        },
      );

      if (
        payload.purpose !== 'oauth-link' ||
        !Number.isSafeInteger(payload.sub) ||
        payload.sub <= 0 ||
        payload.provider !== OAuthProvider.YANDEX ||
        typeof payload.providerId !== 'string' ||
        payload.providerId.length === 0 ||
        typeof payload.email !== 'string'
      ) {
        throw new UnauthorizedException('Токен привязки недействителен');
      }

      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException(
        'Токен привязки недействителен или истёк',
      );
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string } | undefined)?.code === '23505'
    );
  }

  async logout(id: number) {
    await this.usersService.updateRefreshToken(id, null);
  }
}
