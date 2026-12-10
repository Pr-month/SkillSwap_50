import {
  ConflictException,
  Inject,
  Injectable,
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
import { OAuthUserDto } from './dto/oauth-user.dto';

const DUMMY_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8lQ0uJ0Q0uJ0Q0uJ0Q0uJ0Q0uJ0Q0u';

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    @Inject(jwtConfig.KEY)
    private readonly jwtSettings: ConfigType<typeof jwtConfig>,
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

    const safeUser: Partial<User> = { ...user };
    delete safeUser.password;
    delete safeUser.refreshToken;

    return {
      user: safeUser,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async validateYandexUser(dto: OAuthUserDto): Promise<User> {
    const email = dto.email?.trim().toLowerCase();

    if (!email || !isEmail(email)) {
      throw new UnauthorizedException('Яндекс не вернул корректный email');
    }

    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      return existingUser;
    }

    const password = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    const name = (dto.name?.trim() || email.split('@')[0]).slice(0, 100);

    try {
      return await this.usersService.create({
        name,
        email,
        password,
        avatar: dto.avatar ?? undefined,
      });
    } catch (error) {
      // Пользователь мог быть создан параллельным запросом.
      if (this.isUniqueViolation(error)) {
        const user = await this.usersService.findByEmail(email);
        if (user) {
          return user;
        }
      }

      throw error;
    }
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

  private async saveSession(user: User) {
    const tokens = await this.generateTokens(user);
    await this.usersService.updateRefreshToken(
      user.id,
      this.hashRefreshToken(tokens.refreshToken),
    );

    return tokens;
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
