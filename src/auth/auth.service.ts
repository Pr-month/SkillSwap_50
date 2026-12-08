import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { ConfigType } from '@nestjs/config';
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
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new ConflictException(
          'Пользователь с таким email уже существует',
        );
      }
      throw error;
    }

    const tokens = await this.generateTokens(user);
    const hashedTokens = this.hashRefreshToken(tokens.refreshToken);
    await this.usersService.updateRefreshToken(user.id, hashedTokens);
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

  async logout(id: number) {
    await this.usersService.updateRefreshToken(id, null);
  }
}
