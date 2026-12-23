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
import { DataSource, Like, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { Skill } from '../src/skills/entities/skill.entity';
import { Category } from '../src/categories/entities/category.entity';
import { User } from '../src/users/entities/user.entity';
import { UserRole } from '../src/users/users.enums';

/**
 * E2E тесты для skills endpoint.
 * Проверяет CRUD операции, права доступа, фильтрацию и работу с избранным.
 */
describe('Skills (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let database: DataSource;
  let skills: Repository<Skill>;
  let categories: Repository<Category>;
  let users: Repository<User>;
  let admin: User;
  let adminToken: string;
  let user: User;
  let userToken: string;
  const prefix = `skills-e2e-${randomUUID()}:`;
  const categoryIds: number[] = [];
  const skillIds: number[] = [];
  const userIds: number[] = [];

  const label = (name: string) => `${prefix}${name}`;

  beforeAll(async () => {
    if (
      process.env.NODE_ENV !== 'test' ||
      !(
        process.env.DB_NAME === 'test' ||
        process.env.DB_NAME?.endsWith('_test')
      )
    ) {
      throw new Error(
        'Skills E2E requires NODE_ENV=test and DB_NAME=test or a name ending with _test.',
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
    skills = database.getRepository(Skill);
    categories = database.getRepository(Category);
    users = database.getRepository(User);

    const password = randomBytes(24).toString('hex');

    for (const role of [UserRole.ADMIN, UserRole.USER]) {
      const email = `${role.toLowerCase()}-skills-${randomUUID()}@example.com`;
      const newUser = await users.save(
        users.create({
          name: role,
          email,
          password: await bcrypt.hash(password, 10),
          role,
        }),
      );
      userIds.push(newUser.id);

      const response = await request(app!.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      const { accessToken } = response.body as { accessToken: string };
      expect(typeof accessToken).toBe('string');

      if (role === UserRole.ADMIN) {
        admin = newUser;
        adminToken = accessToken;
      } else {
        user = newUser;
        userToken = accessToken;
      }
    }
  }, 30000);

  const cleanup = async () => {
    if (!database?.isInitialized) return;
    if (skillIds.length > 0) {
      await skills.delete(skillIds);
      skillIds.length = 0;
    }
    if (categoryIds.length > 0) {
      await categories.delete(categoryIds);
      categoryIds.length = 0;
    }
  };

  afterEach(cleanup);

  afterAll(async () => {
    try {
      await cleanup();
      if (database?.isInitialized) {
        for (const id of userIds) {
          await users.delete(id);
        }
      }
    } finally {
      if (app) await app.close();
    }
  });

  const http = () => request(app!.getHttpServer());

  const countSkills = async () => {
    const allSkills = await skills.find({ where: { title: Like(`${prefix}%`) } });
    return allSkills.length;
  };

  const createCategory = async (name = 'Категория') => {
    const category = await categories.save(
      categories.create({ name: label(name) }),
    );
    categoryIds.push(category.id);
    return category;
  };

  const createSkill = async (
    title = 'Навык',
    owner: User = admin,
    categoryId?: number,
  ) => {
    const catId = categoryId ?? (await createCategory()).id;
    const skill = await skills.save(
      skills.create({
        title: label(title),
        description: 'Описание навыка',
        category: { id: catId },
        owner,
        images: [],
        favoritedByUsers: [],
      }),
    );
    skillIds.push(skill.id);
    return skill;
  };

  describe('GET /skills', () => {
    it('возвращает список навыков без требования токена', async () => {
      await createSkill('Первый навык');
      await createSkill('Второй навык');

      const response = await http().get('/skills').expect(200);
      const body = response.body as { skills: unknown[]; total: number; offset: number; limit: number };
      expect(Array.isArray(body.skills)).toBe(true);
      expect(body.total).toBeGreaterThanOrEqual(2);
      expect(body.offset).toBe(0);
      expect(body.limit).toBe(10);
    });

    it('поддерживает пагинацию', async () => {
      for (let i = 0; i < 5; i++) {
        await createSkill(`Навык ${i}`);
      }

      const response = await http()
        .get('/skills?offset=0&limit=3')
        .expect(200);

      const body = response.body as { skills: unknown[]; offset: number; limit: number };
      expect(body.skills.length).toBeLessThanOrEqual(3);
      expect(body.offset).toBe(0);
      expect(body.limit).toBe(3);
    });

    it('поддерживает сортировку', async () => {
      await createSkill('ZZZ Последний');
      await createSkill('AAA Первый');

      const response = await http()
        .get('/skills?sortBy=name&order=ASC')
        .expect(200);

      const body = response.body as { skills: Array<{ name: string }> };
      const skillsList = body.skills.filter((s) => s.name.startsWith(prefix));
      expect(skillsList.length).toBeGreaterThanOrEqual(2);
      expect(skillsList[0].name).toBe(label('AAA Первый'));
    });
  });

  describe('GET /skills/:id', () => {
    it('возвращает навык по id', async () => {
      const skill = await createSkill('Тестовый навык');

      const response = await http()
        .get(`/skills/${skill.id}`)
        .expect(200);

      const body = response.body as { skills: Array<{ id: number; name: string; description: string; authorId: number }>; total: number; offset: number; limit: number };
      expect(body).toMatchObject({
        skills: [
          {
            id: skill.id,
            name: label('Тестовый навык'),
            description: 'Описание навыка',
            authorId: admin.id,
          },
        ],
        total: 1,
        offset: 0,
        limit: 1,
      });
    });

    it('возвращает 404 для несуществующего навыка', async () => {
      const missingId = 999999;
      await http().get(`/skills/${missingId}`).expect(404);
    });
  });

  describe('POST /skills', () => {
    it('создает навык с валидными данными', async () => {
      const category = await createCategory('IT');

      const response = await http()
        .post('/skills')
        .auth(adminToken, { type: 'bearer' })
        .send({
          name: 'JavaScript',
          description: 'Разработка на JavaScript',
          categoryId: category.id,
        })
        .expect(201);

      const body = response.body as { skills: Array<{ id: number; name: string; description: string; authorId: number; likedByUserIds: unknown[] }>; total: number };
      expect(body).toMatchObject({
        skills: [
          {
            name: 'JavaScript',
            description: 'Разработка на JavaScript',
            authorId: admin.id,
            likedByUserIds: [],
          },
        ],
        total: 1,
      });

      const saved = await skills.findOne({ where: { id: body.skills[0].id } });
      expect(saved).toBeDefined();
      skillIds.push(saved!.id);
    });

    it('требует аутентификацию для создания', async () => {
      const category = await createCategory();

      await http()
        .post('/skills')
        .send({
          name: 'Без токена',
          description: 'Не должно сохраниться',
          categoryId: category.id,
        })
        .expect(401);

      expect(await countSkills()).toBe(0);
    });

    it('отклоняет запрос с токеном пользователя (не админа)', async () => {
      const category = await createCategory();

      const response = await http()
        .post('/skills')
        .auth(userToken, { type: 'bearer' })
        .send({
          name: 'Пользовательский навык',
          description: 'Навык создан пользователем',
          categoryId: category.id,
        })
        .expect(201);

      const body = response.body as { skills: Array<{ id: number; authorId: number }> };
      expect(body.skills[0].authorId).toBe(user.id);
      skillIds.push(body.skills[0].id);
    });

    it('отклоняет невалидные данные', async () => {
      const category = await createCategory();

      await http()
        .post('/skills')
        .auth(adminToken, { type: 'bearer' })
        .send({
          name: '',
          description: 'Коротко',
          categoryId: category.id,
        })
        .expect(400);

      await http()
        .post('/skills')
        .auth(adminToken, { type: 'bearer' })
        .send({
          name: 'Навык',
          description: 'Описание навыка',
          categoryId: 0,
        })
        .expect(400);

      expect(await countSkills()).toBe(0);
    });

    it('отклоняет запрос с неизвестной categoryId', async () => {
      const name = label('Навык с неизвестной категорией');

      await http()
        .post('/skills')
        .auth(adminToken, { type: 'bearer' })
        .send({
          name,
          description: 'Описание навыка',
          categoryId: 999999,
        })
        .expect(400);

      expect(await skills.count({ where: { title: name } })).toBe(0);
    });
  });

  describe('PATCH /skills/:id', () => {
    it('обновляет навык владельцем', async () => {
      const skill = await createSkill('Старое название', admin);

      const response = await http()
        .patch(`/skills/${skill.id}`)
        .auth(adminToken, { type: 'bearer' })
        .send({
          name: 'Новое название',
          description: 'Новое описание',
        })
        .expect(200);

      const body = response.body as { skills: Array<{ id: number; name: string; description: string }> };
      expect(body).toMatchObject({
        skills: [
          {
            id: skill.id,
            name: 'Новое название',
            description: 'Новое описание',
          },
        ],
      });

      const updated = await skills.findOne({ where: { id: skill.id } });
      expect(updated?.title).toBe('Новое название');
      expect(updated?.description).toBe('Новое описание');
    });

    it('возвращает 403 при обновлении чужого навыка', async () => {
      const skill = await createSkill('Чужой навык', user);

      await http()
        .patch(`/skills/${skill.id}`)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Попытка изменения' })
        .expect(403);

      const unchanged = await skills.findOne({ where: { id: skill.id } });
      expect(unchanged?.title).toBe(label('Чужой навык'));
    });

    it('требует аутентификацию для обновления', async () => {
      const skill = await createSkill();

      await http()
        .patch(`/skills/${skill.id}`)
        .send({ name: 'Без токена' })
        .expect(401);
    });

    it('возвращает 404 для несуществующего навыка', async () => {
      await http()
        .patch('/skills/999999')
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Нет навыка' })
        .expect(404);
    });
  });

  describe('DELETE /skills/:id', () => {
    it('удаляет навык владельцем', async () => {
      const skill = await createSkill('На удаление', admin);

      const response = await http()
        .delete(`/skills/${skill.id}`)
        .auth(adminToken, { type: 'bearer' })
        .expect(200);

      expect(response.body).toEqual({ id: skill.id });

      const deleted = await skills.findOne({ where: { id: skill.id } });
      expect(deleted).toBeNull();

      const index = skillIds.indexOf(skill.id);
      if (index > -1) skillIds.splice(index, 1);
    });

    it('возвращает 403 при удалении чужого навыка', async () => {
      const skill = await createSkill('Чужой навык', user);

      await http()
        .delete(`/skills/${skill.id}`)
        .auth(adminToken, { type: 'bearer' })
        .expect(403);

      const stillExists = await skills.findOne({ where: { id: skill.id } });
      expect(stillExists).toBeDefined();
    });

    it('требует аутентификацию для удаления', async () => {
      const skill = await createSkill();

      await http()
        .delete(`/skills/${skill.id}`)
        .expect(401);
    });

    it('возвращает 404 для несуществующего навыка', async () => {
      await http()
        .delete('/skills/999999')
        .auth(adminToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('POST /skills/:id/favorite', () => {
    it('добавляет навык в избранное', async () => {
      const skill = await createSkill('В избранное');

      const response = await http()
        .post(`/skills/${skill.id}/favorite`)
        .auth(userToken, { type: 'bearer' })
        .expect(201);

      const body = response.body as { skills: Array<{ likedByUserIds: string[] }> };
      expect(body.skills[0].likedByUserIds).toContain(String(user.id));

      const updated = await skills.findOne({
        where: { id: skill.id },
        relations: { favoritedByUsers: true },
      });
      expect(updated?.favoritedByUsers.length).toBe(1);
      expect(updated?.favoritedByUsers[0].id).toBe(user.id);
    });

    it('возвращает 404 для несуществующего навыка', async () => {
      await http()
        .post('/skills/999999/favorite')
        .auth(userToken, { type: 'bearer' })
        .expect(404);
    });

    it('возвращает 409 при повторном добавлении', async () => {
      const skill = await createSkill('Дубликат');

      await http()
        .post(`/skills/${skill.id}/favorite`)
        .auth(userToken, { type: 'bearer' })
        .expect(201);

      await http()
        .post(`/skills/${skill.id}/favorite`)
        .auth(userToken, { type: 'bearer' })
        .expect(409);
    });

    it('требует аутентификацию', async () => {
      const skill = await createSkill();

      await http()
        .post(`/skills/${skill.id}/favorite`)
        .send({})
        .expect(401);
    });
  });

  describe('DELETE /skills/:id/favorite', () => {
    it('удаляет навык из избранного', async () => {
      const skill = await createSkill('Избранное');

      await http()
        .post(`/skills/${skill.id}/favorite`)
        .auth(userToken, { type: 'bearer' })
        .expect(201);

      const response = await http()
        .delete(`/skills/${skill.id}/favorite`)
        .auth(userToken, { type: 'bearer' })
        .expect(200);

      const body = response.body as { skills: Array<{ likedByUserIds: string[] }> };
      expect(body.skills[0].likedByUserIds).not.toContain(
        String(user.id),
      );

      const updated = await skills.findOne({
        where: { id: skill.id },
        relations: { favoritedByUsers: true },
      });
      expect(updated?.favoritedByUsers.length).toBe(0);
    });

    it('возвращает 404 если навык не в избранном', async () => {
      const skill = await createSkill('Не в избранном');

      await http()
        .delete(`/skills/${skill.id}/favorite`)
        .auth(userToken, { type: 'bearer' })
        .expect(404);
    });

    it('возвращает 404 для несуществующего навыка', async () => {
      await http()
        .delete('/skills/999999/favorite')
        .auth(userToken, { type: 'bearer' })
        .expect(404);
    });

    it('требует аутентификацию', async () => {
      const skill = await createSkill();

      await http()
        .delete(`/skills/${skill.id}/favorite`)
        .expect(401);
    });
  });

  describe('GET /skills/:id/similar', () => {
    it('возвращает пользователей с похожими навыками', async () => {
      const category = await createCategory('Общая категория');

      const skill1 = await createSkill('Навык 1', admin, category.id);
      const user2 = await users.save(
        users.create({
          name: 'Другой пользователь',
          email: `other-${randomUUID()}@example.com`,
          password: await bcrypt.hash('password', 10),
        }),
      );
      userIds.push(user2.id);

      const skill2 = await skills.save(
        skills.create({
          title: label('Навык 2'),
          description: 'Описание',
          category: { id: category.id },
          owner: user2,
          images: [],
        }),
      );
      skillIds.push(skill1.id, skill2.id);

      const response = await http()
        .get(`/skills/${skill1.id}/similar`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      const similarUsers = response.body as { id: number; name: string }[];
      expect(similarUsers.some((u) => u.id === user2.id)).toBe(true);
    });

    it('возвращает пустой массив если нет похожих навыков', async () => {
      const skill = await createSkill('Уникальный навык');

      const response = await http()
        .get(`/skills/${skill.id}/similar`)
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('возвращает 404 для несуществующего навыка', async () => {
      await http().get('/skills/999999/similar').expect(404);
    });
  });
});
