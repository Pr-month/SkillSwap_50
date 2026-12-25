import {
  ClassSerializerInterceptor,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { City } from '../src/cities/entities/city.entity';
import { calculateAge } from '../src/common/utils/calculate-age';
import { User } from '../src/users/entities/user.entity';

describe('Users (e2e)', () => {
  const emails: string[] = [];
  const cityIds: number[] = [];
  let app: INestApplication<Server>;
  let database: DataSource | undefined;

  const http = () => request(app.getHttpServer());
  const findMe = (accessToken: string) =>
    http().get('/users/me').set('Authorization', `Bearer ${accessToken}`);
  const updateMe = (accessToken: string) =>
    http().patch('/users/me').set('Authorization', `Bearer ${accessToken}`);
  const changePassword = (accessToken: string) =>
    http()
      .patch('/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`);
  const login = (email: string, password: string) =>
    http().post('/auth/login').send({ email, password });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>();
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
  }, 30000);

  afterEach(async () => {
    if (!database?.isInitialized) return;
    if (emails.length > 0) {
      await database
        .getRepository(User)
        .delete(emails.map((email) => ({ email })));
      emails.length = 0;
    }
    if (cityIds.length > 0) {
      await database.getRepository(City).delete(cityIds);
      cityIds.length = 0;
    }
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  async function register(name = 'Users test') {
    const email = `users-e2e-${randomUUID()}@example.com`;
    const password = randomUUID();
    emails.push(email);
    const response = await http()
      .post('/auth/register')
      .send({ name, email, password })
      .expect(201);
    const { user, accessToken, refreshToken } = response.body as {
      user: { id: number };
      accessToken: string;
      refreshToken: string;
    };
    return { id: user.id, name, email, password, accessToken, refreshToken };
  }

  async function createCity() {
    const city = await app
      .get(DataSource)
      .getRepository(City)
      .save({
        name: `Users test ${randomUUID()}`,
      });
    cityIds.push(city.id);
    return city;
  }

  it('lists public profiles without requiring a token', async () => {
    const account = await register();
    const response = await http().get('/users').expect(200);
    const profiles = response.body as { id: number }[];

    expect(profiles.find(({ id }) => id === account.id)).toEqual({
      id: account.id,
      name: account.name,
      about: null,
      city: null,
      gender: null,
      avatar: null,
      age: null,
    });
  });

  it('returns the profile belonging to each access token', async () => {
    const first = await register('First user');
    const second = await register('Second user');

    for (const account of [first, second]) {
      await findMe(account.accessToken).expect(200, {
        id: account.id,
        name: account.name,
        about: null,
        city: null,
        gender: null,
        avatar: null,
        age: null,
      });
    }
  });

  it('returns a public profile by id without requiring a token', async () => {
    const account = await register('Public profile');
    const city = await createCity();
    await updateMe(account.accessToken).send({ cityId: city.id }).expect(200);

    const response = await http().get(`/users/${account.id}`).expect(200);

    expect(response.body).toEqual({
      id: account.id,
      name: account.name,
      about: null,
      city,
      gender: null,
      avatar: null,
      age: null,
    });
    expect(response.body).not.toHaveProperty('email');
    expect(response.body).not.toHaveProperty('password');
    expect(response.body).not.toHaveProperty('refreshToken');
  });

  it('returns 404 for an unknown user id', async () => {
    await http().get('/users/999999').expect(404);
  });

  it('rejects a non-numeric user id', async () => {
    await http().get('/users/not-a-number').expect(400);
  });

  it.each([
    ['get', '/users/me'],
    ['patch', '/users/me'],
    ['patch', '/users/me/password'],
  ] as const)('rejects %s %s without an access token', async (method, path) => {
    await http()[method](path).expect(401);
  });

  it('rejects a refresh token at the profile endpoint', async () => {
    const account = await register();

    await findMe(account.refreshToken).expect(401);
  });

  it('returns 404 when the token belongs to a deleted user', async () => {
    const account = await register();
    await app.get(DataSource).getRepository(User).delete(account.id);

    await findMe(account.accessToken).expect(404);
  });

  it('saves profile changes and the selected city for the authenticated user', async () => {
    const account = await register();
    const other = await register('Other user');
    const city = await createCity();
    const changes = { name: 'Updated user', about: 'Updated profile' };

    const response = await updateMe(account.accessToken)
      .send({ ...changes, cityId: city.id })
      .expect(200);
    expect(response.body).toMatchObject({ id: account.id, ...changes, city });
    expect(response.body).not.toHaveProperty('password');
    expect(response.body).not.toHaveProperty('refreshToken');

    const ownProfile = await findMe(account.accessToken).expect(200);
    expect(ownProfile.body).toMatchObject({ id: account.id, ...changes, city });
    const otherProfile = await findMe(other.accessToken).expect(200);
    expect(otherProfile.body).toMatchObject({
      id: other.id,
      name: other.name,
      about: null,
      city: null,
    });
  });

  it('saves and returns birthdate as a calendar date', async () => {
    const account = await register();

    const response = await updateMe(account.accessToken)
      .send({ birthdate: '1990-05-15' })
      .expect(200);
    expect(response.body).toMatchObject({
      id: account.id,
      birthdate: '1990-05-15',
    });

    const savedUser = await app
      .get(DataSource)
      .getRepository(User)
      .findOneByOrFail({ id: account.id });
    // Дату проверяем и в БД: PATCH не должен сохранять смещённые сутки.
    expect(savedUser.birthdate).toBe('1990-05-15');

    const ownProfile = await findMe(account.accessToken).expect(200);
    const profileBody = ownProfile.body as { age: unknown };
    // GET /users/me отдаёт возраст, поэтому дата не должна сдвинуть его расчёт.
    expect(profileBody.age).toBe(calculateAge('1990-05-15'));
  });

  it('clears the city when cityId is null', async () => {
    const account = await register();
    const city = await createCity();
    await updateMe(account.accessToken).send({ cityId: city.id }).expect(200);
    await updateMe(account.accessToken).send({ cityId: null }).expect(200);

    const response = await findMe(account.accessToken).expect(200);
    expect(response.body).toMatchObject({ id: account.id, city: null });
  });

  it('rejects an unknown city and keeps the original profile', async () => {
    const account = await register();
    const city = await createCity();
    await app.get(DataSource).getRepository(City).delete(city.id);

    await updateMe(account.accessToken)
      .send({ cityId: city.id, name: 'Should not be saved' })
      .expect(404);

    const response = await findMe(account.accessToken).expect(200);
    expect(response.body).toMatchObject({ name: account.name, city: null });
  });

  it('rejects fields outside the profile update DTO', async () => {
    const account = await register();

    await updateMe(account.accessToken)
      .send({ name: 'Should not be saved', email: 'new@example.com' })
      .expect(400);

    const response = await findMe(account.accessToken).expect(200);
    expect(response.body).toMatchObject({ name: account.name });
  });

  it('changes the password and allows login only with the new password', async () => {
    const account = await register();
    const newPassword = randomUUID();

    await changePassword(account.accessToken)
      .send({ currentPassword: account.password, newPassword })
      .expect(200, '');

    await login(account.email, account.password).expect(401);
    const response = await login(account.email, newPassword).expect(200);
    expect(response.body).toMatchObject({ user: { id: account.id } });
  });

  it('rejects a wrong current password and preserves the old password', async () => {
    const account = await register();
    const newPassword = randomUUID();

    await changePassword(account.accessToken)
      .send({ currentPassword: randomUUID(), newPassword })
      .expect(400);

    await login(account.email, account.password).expect(200);
    await login(account.email, newPassword).expect(401);
  });

  it('rejects a new password shorter than the required minimum', async () => {
    const account = await register();

    await changePassword(account.accessToken)
      .send({ currentPassword: account.password, newPassword: 'short' })
      .expect(400);

    await login(account.email, account.password).expect(200);
  });
});
