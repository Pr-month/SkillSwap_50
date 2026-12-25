import { randomBytes, randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import {
  ClassSerializerInterceptor,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource, IsNull, Like, Not, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { Category } from '../src/categories/entities/category.entity';
import { User } from '../src/users/entities/user.entity';
import { UserRole } from '../src/users/users.enums';
import { Skill } from '../src/skills/entities/skill.entity';
import { CategoryResponseDto } from '../src/categories/dto/category-response.dto';

/**
 * HTTP-сценарии categories на общей тестовой БД, подготовленной задачами #135/#136.
 * Создаёт уникальные фикстуры и удаляет только их; конфигурацию БД и Jest не меняет.
 */
describe('Categories (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let database: DataSource;
  let categories: Repository<Category>;
  let admin: User;
  let adminToken: string;
  let userToken: string;
  const prefix = `categories-e2e-${randomUUID()}:`;
  const userIds: number[] = [];
  const label = (name: string) => `${prefix}${name}`;

  beforeAll(async () => {
    if (
      process.env.NODE_ENV !== 'test' ||
      !(
        process.env.DB_NAME === 'test' || process.env.DB_NAME?.endsWith('_test')
      )
    ) {
      throw new Error(
        'Categories E2E requires NODE_ENV=test and DB_NAME=test or a name ending with _test.',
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
    categories = database.getRepository(Category);
    const password = randomBytes(24).toString('hex');
    const users = database.getRepository(User);
    for (const role of [UserRole.ADMIN, UserRole.USER]) {
      const email = `${role.toLowerCase()}-${randomUUID()}@example.com`;
      const user = await users.save(
        users.create({
          name: role,
          email,
          password: await bcrypt.hash(password, 10),
          role,
        }),
      );
      userIds.push(user.id);
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);
      const { accessToken } = response.body as { accessToken: string };
      expect(typeof accessToken).toBe('string');
      if (role === UserRole.ADMIN) {
        admin = user;
        adminToken = accessToken;
      } else {
        userToken = accessToken;
      }
    }
  }, 30000);

  /** Удаляет только данные этого набора, не очищая общую тестовую БД. */
  const cleanup = async () => {
    if (!database?.isInitialized) return;
    if (admin)
      await database.getRepository(Skill).delete({ owner: { id: admin.id } });
    await categories.delete({
      name: Like(`${prefix}%`),
      parent: Not(IsNull()),
    });
    await categories.delete({ name: Like(`${prefix}%`) });
  };

  afterEach(cleanup);

  afterAll(async () => {
    try {
      await cleanup();
      if (database?.isInitialized) {
        for (const id of userIds) await database.getRepository(User).delete(id);
      }
    } finally {
      if (app) await app.close();
    }
  });

  const http = () => request(app!.getHttpServer());
  const create = (name = 'Категория', parent: Category | null = null) =>
    categories.save(categories.create({ name: label(name), parent }));
  const missingCategoryId = async () => {
    const category = await create('Удалённая фикстура');
    await categories.delete(category.id);
    return category.id;
  };
  const count = () => categories.countBy({ name: Like(`${prefix}%`) });
  const catalog = async () => {
    const response = await http().get('/categories').expect(200);
    expect(Array.isArray(response.body)).toBe(true);
    return (response.body as CategoryResponseDto[]).filter((item) =>
      item.name.startsWith(prefix),
    );
  };

  it('GET is public and returns an array', async () => {
    const response = await http().get('/categories').expect(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it('GET returns only parents with sorted children and no internal fields', async () => {
    const first = await create('Первая');
    const second = await create('Вторая');
    const child1 = await create('Первый ребёнок', first);
    const child2 = await create('Второй ребёнок', first);
    expect(await catalog()).toEqual([
      {
        id: first.id,
        name: first.name,
        children: [
          { id: child1.id, name: child1.name },
          { id: child2.id, name: child2.name },
        ],
      },
      { id: second.id, name: second.name, children: [] },
    ]);
  });

  describe.each(['post', 'patch', 'delete'] as const)(
    '%s authorization',
    (method) => {
      it.each(['anonymous', 'invalid', 'user'] as const)(
        'rejects %s without changing data',
        async (identity) => {
          const category = await create();
          const before = await categories.find({
            where: { name: Like(`${prefix}%`) },
            order: { id: 'ASC' },
          });
          const path =
            method === 'post' ? '/categories' : `/categories/${category.id}`;
          const call = http()[method](path);
          if (identity !== 'anonymous') {
            call.set(
              'Authorization',
              `Bearer ${identity === 'user' ? userToken : 'invalid-token'}`,
            );
          }
          if (method !== 'delete') call.send({ name: label('Изменение') });
          await call.expect(identity === 'user' ? 403 : 401);
          expect(
            await categories.find({
              where: { name: Like(`${prefix}%`) },
              order: { id: 'ASC' },
            }),
          ).toEqual(before);
        },
      );
    },
  );

  it('admin creates a parent and child visible through GET', async () => {
    const root = await http()
      .post('/categories')
      .auth(adminToken, { type: 'bearer' })
      .send({ name: label('IT') })
      .expect(201);
    const parent = root.body as { id: number; name: string };
    const childResponse = await http()
      .post('/categories')
      .auth(adminToken, { type: 'bearer' })
      .send({ name: label('Backend'), parentId: parent.id })
      .expect(201);
    const child = childResponse.body as { id: number };
    expect(
      (
        await categories.findOneOrFail({
          where: { id: child.id },
          relations: { parent: true },
        })
      ).parent?.id,
    ).toBe(parent.id);
    expect(await catalog()).toEqual([
      {
        id: parent.id,
        name: label('IT'),
        children: [{ id: child.id, name: label('Backend') }],
      },
    ]);
  });

  it.each([
    {},
    { name: '' },
    { name: label('IT'), extra: true },
    { name: label('IT'), parentId: 0 },
    { name: label('IT'), parentId: -1 },
    { name: label('IT'), parentId: 'invalid' },
  ])('POST rejects invalid input %j', async (body) => {
    await http()
      .post('/categories')
      .auth(adminToken, { type: 'bearer' })
      .send(body)
      .expect(400);
    expect(await count()).toBe(0);
  });

  it('POST rejects a missing parent without inserting a category', async () => {
    const parentId = await missingCategoryId();
    await http()
      .post('/categories')
      .auth(adminToken, { type: 'bearer' })
      .send({ name: label('Child'), parentId })
      .expect(404);
    expect(await count()).toBe(0);
  });

  it('admin renames a child while retaining its parent', async () => {
    const parent = await create('Родитель');
    const child = await create('Ребёнок', parent);
    await http()
      .patch(`/categories/${child.id}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ name: label('Новое имя') })
      .expect(200);
    const saved = await categories.findOneOrFail({
      where: { id: child.id },
      relations: { parent: true },
    });
    expect(saved.name).toBe(label('Новое имя'));
    expect(saved.parent?.id).toBe(parent.id);
    expect(await catalog()).toEqual([
      {
        id: parent.id,
        name: parent.name,
        children: [{ id: child.id, name: saved.name }],
      },
    ]);
  });

  it.each([
    { name: '' },
    { name: label('Новое имя'), extra: true },
    { parentId: 1 },
  ])('PATCH rejects invalid input %j', async (body) => {
    const category = await create();
    await http()
      .patch(`/categories/${category.id}`)
      .auth(adminToken, { type: 'bearer' })
      .send(body)
      .expect(400);
    expect((await categories.findOneByOrFail({ id: category.id })).name).toBe(
      category.name,
    );
  });

  it.each(['patch', 'delete'] as const)(
    '%s returns 404 for a missing category',
    async (method) => {
      const id = await missingCategoryId();
      const call = http()
        [method](`/categories/${id}`)
        .auth(adminToken, { type: 'bearer' });
      if (method === 'patch') call.send({ name: label('Нет категории') });
      await call.expect(404);
      expect(await count()).toBe(0);
    },
  );

  it.each(['patch', 'delete'] as const)(
    '%s rejects a nonnumeric id',
    async (method) => {
      const category = await create();
      const call = http()
        [method]('/categories/invalid')
        .auth(adminToken, { type: 'bearer' });
      if (method === 'patch') call.send({ name: label('Изменение') });
      await call.expect(400);
      expect(await count()).toBe(1);
      expect((await categories.findOneByOrFail({ id: category.id })).name).toBe(
        category.name,
      );
    },
  );

  it('admin deletes a leaf and then its empty parent', async () => {
    const parent = await create('Родитель');
    const child = await create('Ребёнок', parent);
    const response = await http()
      .delete(`/categories/${child.id}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(200);
    expect(response.body).toEqual({ id: child.id });
    expect(await categories.findOneBy({ id: child.id })).toBeNull();
    await http()
      .delete(`/categories/${parent.id}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(200);
    expect(await catalog()).toEqual([]);
  });

  it('DELETE refuses a category with children and preserves both records', async () => {
    const parent = await create('Родитель');
    const child = await create('Ребёнок', parent);
    await http()
      .delete(`/categories/${parent.id}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(409);
    expect(await count()).toBe(2);
    expect(
      (
        await categories.findOneOrFail({
          where: { id: child.id },
          relations: { parent: true },
        })
      ).parent?.id,
    ).toBe(parent.id);
  });

  it('DELETE refuses a category referenced by a skill and preserves the skill', async () => {
    const category = await create();
    const skills = database.getRepository(Skill);
    const skill = await skills.save(
      skills.create({ title: 'Навык', category, owner: admin, images: [] }),
    );
    await http()
      .delete(`/categories/${category.id}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(409);
    expect(await count()).toBe(1);
    expect(await skills.findOneBy({ id: skill.id })).not.toBeNull();
  });
});
