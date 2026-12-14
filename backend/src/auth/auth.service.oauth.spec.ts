import { createHash } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource, QueryFailedError } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/users.enums';
import { OAuthProvider } from './oauth.enums';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const uniqueViolation = () =>
  new QueryFailedError('INSERT', [], {
    code: '23505',
  } as unknown as Error);

const makeUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 1,
    name: 'Тестовый пользователь',
    email: 'test@example.com',
    password: 'hash',
    about: null,
    birthdate: null,
    city: null,
    gender: null,
    avatar: null,
    role: UserRole.USER,
    refreshToken: null,
    ...overrides,
  }) as User;

describe('AuthService OAuth', () => {
  const usersFindOne = jest.fn();
  const usersFindOneBy = jest.fn();
  const usersUpdate = jest.fn();
  const usersCreate = jest.fn((value: unknown) => value);
  const usersSave = jest.fn();
  const usersRepository = {
    findOne: usersFindOne,
    findOneBy: usersFindOneBy,
    update: usersUpdate,
    create: usersCreate,
    save: usersSave,
  };

  const oauthFindOne = jest.fn();
  const oauthInsert = jest.fn();
  const oauthCreate = jest.fn((value: unknown) => value);
  const oauthSave = jest.fn();
  const oauthRepository = {
    findOne: oauthFindOne,
    insert: oauthInsert,
    create: oauthCreate,
    save: oauthSave,
  };

  const manager = {
    getRepository: (entity: unknown) =>
      entity === User ? usersRepository : oauthRepository,
  };
  const transaction = jest.fn(
    (callback: (managerArg: typeof manager) => unknown) =>
      Promise.resolve(callback(manager)),
  );
  const dataSource = {
    getRepository: (entity: unknown) =>
      entity === User ? usersRepository : oauthRepository,
    transaction,
  } as unknown as DataSource;

  const signAsync = jest.fn();
  const verifyAsync = jest.fn();
  const jwtService = {
    signAsync,
    verifyAsync,
  } as unknown as JwtService;

  const findByEmail = jest.fn();
  const updateRefreshToken = jest.fn();
  const usersService = {
    findByEmail,
    updateRefreshToken,
    create: jest.fn(),
  } as unknown as UsersService;

  const service = new AuthService(dataSource, jwtService, usersService, {
    accessSecret: 'access-test-secret',
    refreshSecret: 'refresh-test-secret',
    accessExpiresIn: 900,
    refreshExpiresIn: 604800,
  });

  beforeEach(() => jest.clearAllMocks());

  it('входит по привязке, даже если Яндекс вернул другой email', async () => {
    const linkedUser = makeUser({ id: 10, email: 'local@example.com' });
    oauthFindOne.mockResolvedValueOnce({
      id: 1,
      userId: 10,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-1',
      user: linkedUser,
    });

    await expect(
      service.validateYandexUser({
        provider: OAuthProvider.YANDEX,
        providerId: 'yandex-1',
        email: 'changed@example.com',
      }),
    ).resolves.toEqual({ status: 'authenticated', user: linkedUser });

    expect(findByEmail).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('входит по привязке без email в профиле Яндекса', async () => {
    const linkedUser = makeUser({ id: 10 });
    oauthFindOne.mockResolvedValueOnce({
      id: 1,
      userId: 10,
      user: linkedUser,
    });

    await expect(
      service.validateYandexUser({
        provider: OAuthProvider.YANDEX,
        providerId: 'yandex-1',
      }),
    ).resolves.toEqual({ status: 'authenticated', user: linkedUser });
  });

  it('требует явной привязки, если email уже занят', async () => {
    const existingUser = makeUser({ id: 5, email: 'existing@example.com' });
    oauthFindOne.mockResolvedValueOnce(null);
    findByEmail.mockResolvedValueOnce(existingUser);
    signAsync.mockResolvedValueOnce('link-token');

    await expect(
      service.validateYandexUser({
        provider: OAuthProvider.YANDEX,
        providerId: 'yandex-2',
        email: ' Existing@Example.com ',
      }),
    ).resolves.toEqual({
      status: 'link_required',
      provider: OAuthProvider.YANDEX,
      email: 'existing@example.com',
      linkToken: 'link-token',
    });

    expect(findByEmail).toHaveBeenCalledWith('existing@example.com');
    expect(signAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: 5,
        provider: OAuthProvider.YANDEX,
        providerId: 'yandex-2',
        email: 'existing@example.com',
        purpose: 'oauth-link',
      }),
      expect.objectContaining({
        secret: 'access-test-secret',
        audience: 'oauth-account-link',
        expiresIn: 600,
      }),
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it('создаёт пользователя и привязку в одной транзакции', async () => {
    const createdUser = makeUser({
      id: 6,
      name: 'Иван',
      email: 'ivan@example.com',
    });
    oauthFindOne.mockResolvedValueOnce(null);
    findByEmail.mockResolvedValueOnce(null);
    (bcrypt.hash as jest.Mock).mockResolvedValueOnce('oauth-password-hash');
    usersSave.mockResolvedValueOnce(createdUser);
    oauthSave.mockResolvedValueOnce({});

    await expect(
      service.validateYandexUser({
        provider: OAuthProvider.YANDEX,
        providerId: 'yandex-3',
        email: 'ivan@example.com',
        name: '  Иван  ',
        avatar: 'https://avatars.yandex.net/get-yapic/1/islands-200',
      }),
    ).resolves.toEqual({ status: 'authenticated', user: createdUser });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(usersSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Иван',
        email: 'ivan@example.com',
        password: 'oauth-password-hash',
        avatar: 'https://avatars.yandex.net/get-yapic/1/islands-200',
      }),
    );
    expect(oauthSave).toHaveBeenCalledWith({
      userId: 6,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-3',
    });
  });

  it('после конфликта повторно ищет привязку и входит в неё', async () => {
    const linkedUser = makeUser({ id: 10 });
    oauthFindOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ userId: 10, user: linkedUser });
    findByEmail.mockResolvedValueOnce(null);
    (bcrypt.hash as jest.Mock).mockResolvedValueOnce('oauth-password-hash');
    transaction.mockRejectedValueOnce(uniqueViolation());

    await expect(
      service.validateYandexUser({
        provider: OAuthProvider.YANDEX,
        providerId: 'yandex-4',
        email: 'race@example.com',
      }),
    ).resolves.toEqual({ status: 'authenticated', user: linkedUser });

    expect(oauthFindOne).toHaveBeenCalledTimes(2);
  });

  it('после конфликта по email требует привязку', async () => {
    const existingUser = makeUser({ id: 5, email: 'race@example.com' });
    oauthFindOne.mockResolvedValue(null);
    findByEmail.mockResolvedValueOnce(null).mockResolvedValueOnce(existingUser);
    (bcrypt.hash as jest.Mock).mockResolvedValueOnce('oauth-password-hash');
    transaction.mockRejectedValueOnce(uniqueViolation());
    signAsync.mockResolvedValueOnce('link-token');

    await expect(
      service.validateYandexUser({
        provider: OAuthProvider.YANDEX,
        providerId: 'yandex-5',
        email: 'race@example.com',
      }),
    ).resolves.toEqual({
      status: 'link_required',
      provider: OAuthProvider.YANDEX,
      email: 'race@example.com',
      linkToken: 'link-token',
    });

    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, '', 'not-an-email'])(
    'отклоняет вход без корректного email, если привязки нет: %s',
    async (email) => {
      oauthFindOne.mockResolvedValueOnce(null);

      await expect(
        service.validateYandexUser({
          provider: OAuthProvider.YANDEX,
          providerId: 'yandex-6',
          email,
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(transaction).not.toHaveBeenCalled();
    },
  );

  it('отклоняет вход без providerId', async () => {
    await expect(
      service.validateYandexUser({
        provider: OAuthProvider.YANDEX,
        providerId: '  ',
        email: 'test@example.com',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(oauthFindOne).not.toHaveBeenCalled();
  });

  it('привязывает OAuth-аккаунт к текущему пользователю', async () => {
    const user = makeUser({ id: 5 });
    verifyAsync.mockResolvedValueOnce({
      sub: 5,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-7',
      email: user.email,
      purpose: 'oauth-link',
    });
    usersFindOneBy.mockResolvedValueOnce(user);
    oauthFindOne.mockResolvedValueOnce(null);
    oauthInsert.mockResolvedValueOnce({});

    await expect(service.linkOAuthAccount(5, 'link-token')).resolves.toEqual({
      linked: true,
      provider: OAuthProvider.YANDEX,
    });

    expect(verifyAsync).toHaveBeenCalledWith('link-token', {
      secret: 'access-test-secret',
      audience: 'oauth-account-link',
    });
    expect(oauthInsert).toHaveBeenCalledWith({
      userId: 5,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-7',
    });
  });

  it('не позволяет привязать чужой linkToken', async () => {
    verifyAsync.mockResolvedValueOnce({
      sub: 6,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-8',
      email: 'other@example.com',
      purpose: 'oauth-link',
    });

    await expect(
      service.linkOAuthAccount(5, 'link-token'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(oauthInsert).not.toHaveBeenCalled();
  });

  it('отклоняет недействительный linkToken', async () => {
    verifyAsync.mockRejectedValueOnce(new Error('invalid token'));

    await expect(
      service.linkOAuthAccount(5, 'bad-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('не привязывает аккаунт, уже привязанный к другому пользователю', async () => {
    verifyAsync.mockResolvedValueOnce({
      sub: 5,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-9',
      email: 'test@example.com',
      purpose: 'oauth-link',
    });
    usersFindOneBy.mockResolvedValueOnce(makeUser({ id: 5 }));
    oauthFindOne.mockResolvedValueOnce({ userId: 6 });

    await expect(
      service.linkOAuthAccount(5, 'link-token'),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(oauthInsert).not.toHaveBeenCalled();
  });

  it('считает повторную привязку того же аккаунта успешной', async () => {
    verifyAsync.mockResolvedValueOnce({
      sub: 5,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-10',
      email: 'test@example.com',
      purpose: 'oauth-link',
    });
    usersFindOneBy.mockResolvedValueOnce(makeUser({ id: 5 }));
    oauthFindOne.mockResolvedValueOnce({ userId: 5 });

    await expect(service.linkOAuthAccount(5, 'link-token')).resolves.toEqual({
      linked: true,
      provider: OAuthProvider.YANDEX,
    });

    expect(oauthInsert).not.toHaveBeenCalled();
  });

  it('после гонки при привязке возвращает успех для того же пользователя', async () => {
    verifyAsync.mockResolvedValueOnce({
      sub: 5,
      provider: OAuthProvider.YANDEX,
      providerId: 'yandex-11',
      email: 'test@example.com',
      purpose: 'oauth-link',
    });
    usersFindOneBy.mockResolvedValueOnce(makeUser({ id: 5 }));
    oauthFindOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ userId: 5 });
    oauthInsert.mockRejectedValueOnce(uniqueViolation());

    await expect(service.linkOAuthAccount(5, 'link-token')).resolves.toEqual({
      linked: true,
      provider: OAuthProvider.YANDEX,
    });
  });

  it('сохраняет refresh-токен после входа через OAuth', async () => {
    const user = makeUser({ id: 8, email: 'oauth@example.com' });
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
