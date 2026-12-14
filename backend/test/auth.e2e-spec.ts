import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import {
  ClassSerializerInterceptor,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource, Like, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { User } from '../src/users/entities/user.entity';
import { City } from '../src/cities/entities/city.entity';
import { UserRole } from '../src/users/users.enums';

describe('Auth (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let database: DataSource;
  let users: Repository<User>;
  let cities: Repository<City>;
  const prefix = `auth-e2e-${randomUUID()}`;
  const password = 'password1';

  beforeAll(async () => {
    if (
      process.env.NODE_ENV !== 'test' ||
      !(
        process.env.DB_NAME === 'test' || process.env.DB_NAME?.endsWith('_test')
      )
    ) {
      throw new Error(
        'Auth E2E requires NODE_ENV=test and DB_NAME=test or a name ending with _test.',
      );
    }

    const fixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = fixture.createNestApplication<INestApplication<App>>();
    app.useLogger(false);
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        forbidUnknownValues: true,
      }),
    );
    app.useGlobalInterceptors(
      new ClassSerializerInterceptor(app.get(Reflector)),
    );
    await app.init();
    database = app.get(DataSource);
    users = database.getRepository(User);
    cities = database.getRepository(City);
  }, 30000);

  const cleanup = async () => {
    if (!database?.isInitialized) return;
    await users.delete({ email: Like(`${prefix}-%@example.com`) });
    await cities.delete({ name: Like(`${prefix}%`) });
  };

  afterEach(cleanup);

  afterAll(async () => {
    try {
      await cleanup();
    } finally {
      if (app) await app.close();
    }
  });

  const http = () => request(app!.getHttpServer());
  const emailFor = (label: string) =>
    `${prefix}-${label}@example.com`.toLowerCase();

  const register = (email: string, extra: Record<string, unknown> = {}) =>
    http()
      .post('/auth/register')
      .send({ name: 'Анна', email, password, ...extra });

  it('registers a user and stores a password hash', async () => {
    const email = emailFor('register');
    const response = await register(email).expect(201);
    const body = response.body as {
      accessToken: string;
      refreshToken: string;
      user: {
        id: number;
        name: string;
        email: string;
        role: UserRole;
      };
    };

    expect(body.accessToken).toEqual(expect.any(String));
    expect(body.refreshToken).toEqual(expect.any(String));
    expect(body.user).toMatchObject({
      name: 'Анна',
      email,
      role: UserRole.USER,
    });
    expect(body.user).not.toHaveProperty('password');
    expect(body.user).not.toHaveProperty('refreshToken');

    const saved = await users.findOneByOrFail({ email });
    expect(saved.id).toBe(body.user.id);
    expect(saved.password).not.toBe(password);
    expect(await bcrypt.compare(password, saved.password)).toBe(true);
    expect(saved.refreshToken?.startsWith('sha256:')).toBe(true);
  });

  it('registers a user in an existing city', async () => {
    const city = await cities.save(cities.create({ name: `${prefix}-Казань` }));
    const email = emailFor('city');
    const response = await register(email, { cityId: city.id }).expect(201);
    const body = response.body as { user: { id: number } };

    const saved = await users.findOneOrFail({
      where: { id: body.user.id },
      relations: { city: true },
    });
    expect(saved.city?.id).toBe(city.id);
  });

  it('rejects a duplicate email', async () => {
    const email = emailFor('duplicate');
    await register(email).expect(201);

    const response = await register(email).expect(409);
    expect(response.body).toMatchObject({
      statusCode: 409,
      message: 'Пользователь с таким email уже существует',
    });
    expect(await users.countBy({ email })).toBe(1);
  });

  it('rejects registration when the city does not exist', async () => {
    const city = await cities.save(
      cities.create({ name: `${prefix}-Удалённый` }),
    );
    await cities.delete(city.id);
    const email = emailFor('missing-city');

    const response = await register(email, { cityId: city.id }).expect(404);
    expect(response.body).toMatchObject({
      statusCode: 404,
      message: `City with id ${city.id} not found`,
    });
    expect(await users.findOneBy({ email })).toBeNull();
  });

  it.each([
    {},
    { name: '', email: 'invalid', password: 'short' },
    { name: 'Анна', email: 'not-an-email', password },
    { name: 'Анна', email: 'user@example.com', password: 'short' },
    { name: 'Анна', email: 'user@example.com', password, extra: true },
    { name: 'Анна', email: 'user@example.com', password, cityId: 0 },
  ])('rejects invalid registration %j', async (body) => {
    const before = await users.count();
    await http().post('/auth/register').send(body).expect(400);
    expect(await users.count()).toBe(before);
  });

  it('logs in with a normalized email', async () => {
    const email = emailFor('login');
    await register(email).expect(201);

    const response = await http()
      .post('/auth/login')
      .send({ email: `  ${email.toUpperCase()}  `, password })
      .expect(200);
    const body = response.body as {
      accessToken: string;
      user: { id: number; email: string; name: string; role: UserRole };
    };

    expect(typeof body.accessToken).toBe('string');
    expect(body).not.toHaveProperty('refreshToken');
    expect(body.user).toEqual({
      id: body.user.id,
      email,
      name: 'Анна',
      role: UserRole.USER,
    });
    expect(typeof body.user.id).toBe('number');
  });

  it('rejects an unknown user and a wrong password', async () => {
    const email = emailFor('wrong-password');
    await register(email).expect(201);

    for (const credentials of [
      { email: emailFor('missing'), password },
      { email, password: 'wrong-password' },
    ]) {
      const response = await http()
        .post('/auth/login')
        .send(credentials)
        .expect(401);
      expect(response.body).toMatchObject({
        statusCode: 401,
        message: 'Неверный email или пароль',
      });
    }
  });

  it.each([
    {},
    { email: 'not-an-email', password },
    { email: 'user@example.com', password: 'short' },
    { email: 'user@example.com', password, extra: true },
  ])('rejects invalid login %j', async (body) => {
    await http().post('/auth/login').send(body).expect(400);
  });

  it('logout clears the refresh token and rejects it afterwards', async () => {
    const email = emailFor('logout');
    const registered = await register(email).expect(201);
    const { accessToken, refreshToken, user } = registered.body as {
      accessToken: string;
      refreshToken: string;
      user: { id: number };
    };

    await http()
      .post('/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);
    expect(
      (await users.findOneByOrFail({ id: user.id })).refreshToken,
    ).toBeNull();

    await http()
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${refreshToken}`)
      .expect(401);

    const login = await http()
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    expect((login.body as { accessToken: string }).accessToken).toEqual(
      expect.any(String),
    );
  });

  it.each(['anonymous', 'invalid', 'refresh'] as const)(
    'logout rejects %s',
    async (identity) => {
      const email = emailFor(`logout-${identity}`);
      const registered = await register(email).expect(201);
      const { refreshToken } = registered.body as { refreshToken: string };
      const call = http().post('/auth/logout');

      if (identity === 'invalid') {
        call.set('Authorization', 'Bearer invalid-token');
      }
      if (identity === 'refresh') {
        call.set('Authorization', `Bearer ${refreshToken}`);
      }

      await call.expect(401);
      expect((await users.findOneByOrFail({ email })).refreshToken).toEqual(
        expect.any(String),
      );
    },
  );

  it('rotates refresh tokens from the header and then from the body', async () => {
    const email = emailFor('refresh');
    const registered = await register(email).expect(201);
    const first = registered.body as {
      accessToken: string;
      refreshToken: string;
    };

    const rotated = await http()
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${first.refreshToken}`)
      .expect(200);
    const second = rotated.body as {
      accessToken: string;
      refreshToken: string;
    };
    expect(second.accessToken).toEqual(expect.any(String));
    expect(second.refreshToken).toEqual(expect.any(String));
    expect(second.refreshToken).not.toBe(first.refreshToken);

    await http()
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${first.refreshToken}`)
      .expect(401);

    const fromBody = await http()
      .post('/auth/refresh')
      .send({ refreshToken: second.refreshToken })
      .expect(200);
    const third = fromBody.body as { refreshToken: string };
    expect(third.refreshToken).not.toBe(second.refreshToken);

    await http()
      .post('/auth/refresh')
      .send({ refreshToken: second.refreshToken })
      .expect(401);
  });

  it.each([undefined, 'invalid-token'] as const)(
    'refresh rejects %s',
    async (token) => {
      const call = http().post('/auth/refresh');
      if (token) call.set('Authorization', `Bearer ${token}`);
      await call.expect(401);
    },
  );

  it('rejects an access token on the refresh route', async () => {
    const email = emailFor('access-on-refresh');
    const registered = await register(email).expect(201);
    const { accessToken, refreshToken } = registered.body as {
      accessToken: string;
      refreshToken: string;
    };

    await http()
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);

    await http()
      .post('/auth/refresh')
      .set('Authorization', `Bearer ${refreshToken}`)
      .expect(200);
  });
});
