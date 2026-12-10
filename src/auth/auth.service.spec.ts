import { createHash } from 'node:crypto';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource, QueryFailedError } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { UserRole } from '../users/users.enums';
import type { User } from '../users/entities/user.entity';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

describe('AuthService', () => {
  const findOne = jest.fn();
  const findOneBy = jest.fn();
  const update = jest.fn();
  const repository = { findOne, findOneBy, update };
  const dataSource = {
    getRepository: () => repository,
  } as unknown as DataSource;

  const signAsync = jest.fn();
  const jwtService = { signAsync } as unknown as JwtService;
  const updateRefreshToken = jest.fn();
  const findByEmail = jest.fn();
  const createUser = jest.fn();
  const usersService = {
    updateRefreshToken,
    findByEmail,
    create: createUser,
  } as unknown as UsersService;

  const service = new AuthService(dataSource, jwtService, usersService, {
    accessSecret: 'access-test-secret',
    refreshSecret: 'refresh-test-secret',
    accessExpiresIn: 900,
    refreshExpiresIn: 604800,
  });

  beforeEach(() => jest.clearAllMocks());

  it('пользователь не найден → 401', async () => {
    findOne.mockResolvedValue(null);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    await expect(
      service.login({ email: 'x@y.z', password: '12345678' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('неверный пароль → 401', async () => {
    findOne.mockResolvedValue({ id: 1, email: 'a@b.c', password: 'hash' });
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    await expect(
      service.login({ email: 'a@b.c', password: 'wrongpass' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('успех → возвращает accessToken и user без password', async () => {
    findOne.mockResolvedValue({
      id: 1,
      email: 'a@b.c',
      name: 'Test',
      password: 'hash',
      role: UserRole.USER,
    });
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    signAsync.mockResolvedValue('jwt.token');

    const result = await service.login({
      email: 'a@b.c',
      password: 'pass1234',
    });

    expect(result.accessToken).toBe('jwt.token');
    expect(result.user).toEqual({
      id: 1,
      email: 'a@b.c',
      name: 'Test',
      role: UserRole.USER,
    });
    expect(result.user).not.toHaveProperty('password');
  });

  it('отклоняет обновление токена, если пользователь не найден', async () => {
    findOneBy.mockResolvedValueOnce(null);

    await expect(
      service.refresh(1, 'old-refresh-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('отклоняет старый refresh-токен после его обновления', async () => {
    const currentTokenHash = createHash('sha256')
      .update('current-refresh-token')
      .digest('hex');

    findOneBy.mockResolvedValueOnce({
      id: 1,
      refreshToken: `sha256:${currentTokenHash}`,
    });

    await expect(
      service.refresh(1, 'old-refresh-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('обновляет пару токенов и сохраняет хеш нового refresh-токена', async () => {
    const oldToken = 'old-refresh-token';
    const newToken = 'new-refresh-token';
    const oldHash = `sha256:${createHash('sha256').update(oldToken).digest('hex')}`;
    const newHash = `sha256:${createHash('sha256').update(newToken).digest('hex')}`;

    findOneBy.mockResolvedValueOnce({
      id: 1,
      email: 'a@b.c',
      role: UserRole.USER,
      refreshToken: oldHash,
    });
    signAsync
      .mockResolvedValueOnce('new-access-token')
      .mockResolvedValueOnce(newToken);
    update.mockResolvedValueOnce({ affected: 1 });

    await expect(service.refresh(1, oldToken)).resolves.toEqual({
      accessToken: 'new-access-token',
      refreshToken: newToken,
    });
    expect(update).toHaveBeenCalledWith(
      { id: 1, refreshToken: oldHash },
      { refreshToken: newHash },
    );
  });

  it('отклоняет обновление, если сохранённый токен уже изменился', async () => {
    const oldToken = 'old-refresh-token';
    const oldHash = `sha256:${createHash('sha256').update(oldToken).digest('hex')}`;

    findOneBy.mockResolvedValueOnce({
      id: 1,
      email: 'a@b.c',
      role: UserRole.USER,
      refreshToken: oldHash,
    });
    signAsync
      .mockResolvedValueOnce('new-access-token')
      .mockResolvedValueOnce('new-refresh-token');
    update.mockResolvedValueOnce({ affected: 0 });

    await expect(service.refresh(1, oldToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('очищает refresh-токен пользователя при выходе', async () => {
    updateRefreshToken.mockResolvedValueOnce(undefined);

    await service.logout(1);

    expect(updateRefreshToken).toHaveBeenCalledWith(1, null);
  });

  it('отклоняет регистрацию с занятым email', async () => {
    findByEmail.mockResolvedValueOnce({ id: 1 });

    await expect(
      service.register({
        name: 'Тестовый пользователь',
        email: 'taken@example.com',
        password: 'pass1234',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(findByEmail).toHaveBeenCalledWith('taken@example.com');
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('регистрирует пользователя и возвращает профиль без секретных полей', async () => {
    const dto = {
      name: 'Тестовый пользователь',
      email: 'new@example.com',
      password: 'pass1234',
    };
    const profile = {
      id: 1,
      name: dto.name,
      email: dto.email,
      role: UserRole.USER,
    };

    findByEmail.mockResolvedValueOnce(null);
    (bcrypt.hash as jest.Mock).mockResolvedValueOnce('password-hash');
    createUser.mockResolvedValueOnce({
      ...profile,
      password: 'password-hash',
      refreshToken: null,
    });
    signAsync
      .mockResolvedValueOnce('new-access-token')
      .mockResolvedValueOnce('new-refresh-token');
    updateRefreshToken.mockResolvedValueOnce(undefined);

    await expect(service.register(dto)).resolves.toEqual({
      user: profile,
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
    });
    expect(bcrypt.hash).toHaveBeenCalledWith(dto.password, 10);
    expect(createUser).toHaveBeenCalledWith({
      ...dto,
      password: 'password-hash',
    });

    const refreshHash = createHash('sha256')
      .update('new-refresh-token')
      .digest('hex');
    expect(updateRefreshToken).toHaveBeenCalledWith(1, `sha256:${refreshHash}`);
  });

  describe('вход через Яндекс', () => {
    it('возвращает существующего пользователя по нормализованному email', async () => {
      const user = {
        id: 5,
        email: 'oauth@example.com',
      } as User;
      findByEmail.mockResolvedValueOnce(user);

      await expect(
        service.validateYandexUser({
          provider: 'yandex',
          providerId: '42',
          email: ' OAuth@Example.com ',
        }),
      ).resolves.toBe(user);

      expect(findByEmail).toHaveBeenCalledWith('oauth@example.com');
      expect(createUser).not.toHaveBeenCalled();
    });

    it('создаёт пользователя при первом входе через Яндекс', async () => {
      const created = {
        id: 6,
        name: 'Иван',
        email: 'ivan@example.com',
      };
      findByEmail.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValueOnce('oauth-password-hash');
      createUser.mockResolvedValueOnce(created);

      await expect(
        service.validateYandexUser({
          provider: 'yandex',
          providerId: '43',
          email: 'ivan@example.com',
          name: '  Иван  ',
          avatar: 'https://avatars.yandex.net/get-yapic/1/islands-200',
        }),
      ).resolves.toBe(created);

      expect(bcrypt.hash).toHaveBeenCalledWith(expect.any(String), 10);
      expect(createUser).toHaveBeenCalledWith({
        name: 'Иван',
        email: 'ivan@example.com',
        password: 'oauth-password-hash',
        avatar: 'https://avatars.yandex.net/get-yapic/1/islands-200',
      });
    });

    it.each([undefined, '', 'not-an-email'])(
      'отклоняет вход без корректного email: %s',
      async (email) => {
        await expect(
          service.validateYandexUser({
            provider: 'yandex',
            providerId: '44',
            email,
          }),
        ).rejects.toBeInstanceOf(UnauthorizedException);

        expect(findByEmail).not.toHaveBeenCalled();
        expect(createUser).not.toHaveBeenCalled();
      },
    );

    it('возвращает пользователя, созданного параллельным запросом', async () => {
      const existing = {
        id: 7,
        email: 'race@example.com',
      } as User;
      findByEmail.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
      (bcrypt.hash as jest.Mock).mockResolvedValueOnce('oauth-password-hash');
      createUser.mockRejectedValueOnce(
        new QueryFailedError('INSERT', [], {
          code: '23505',
        } as unknown as Error),
      );

      await expect(
        service.validateYandexUser({
          provider: 'yandex',
          providerId: '45',
          email: 'race@example.com',
        }),
      ).resolves.toBe(existing);
    });

    it('сохраняет refresh-токен после успешного входа', async () => {
      const user = {
        id: 8,
        email: 'oauth@example.com',
        role: UserRole.USER,
      } as User;
      signAsync
        .mockResolvedValueOnce('oauth-access-token')
        .mockResolvedValueOnce('oauth-refresh-token');
      updateRefreshToken.mockResolvedValueOnce(undefined);

      await expect(service.loginWithOAuth(user)).resolves.toEqual({
        accessToken: 'oauth-access-token',
        refreshToken: 'oauth-refresh-token',
      });

      const refreshHash = createHash('sha256')
        .update('oauth-refresh-token')
        .digest('hex');
      expect(updateRefreshToken).toHaveBeenCalledWith(
        user.id,
        `sha256:${refreshHash}`,
      );
    });
  });
});
