import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Server } from 'http';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest');

import { CitiesController } from '../src/cities/cities.controller';
import { CitiesService } from '../src/cities/cities.service';
import { City } from '../src/cities/entities/city.entity';
import { User } from '../src/users/entities/user.entity';
import { Skill } from '../src/skills/entities/skill.entity';
import { Category } from '../src/categories/entities/category.entity';
import { Request as RequestEntity } from '../src/request/entities/request.entity';

jest.setTimeout(30000);

// @nestjs/passport — ESM; не маппится в test/jest-e2e.json, мокаем здесь.
// ts-jest хойстит jest.mock выше импортов, поэтому CitiesController грузится уже с моком.
jest.mock('@nestjs/passport', () => ({
  AuthGuard: () => class MockAuthGuard {},
  PassportModule: { register: () => ({ module: class {} }) },
}));

interface CityResponse {
  id: number;
  name: string;
}

describe('Cities (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let httpServer: Server;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: process.env.DB_HOST ?? 'localhost',
          port: Number(process.env.DB_PORT) || 5432,
          username: process.env.DB_USER ?? 'postgres',
          password: process.env.DB_PASSWORD ?? 'postgres',
          database: process.env.DB_NAME ?? 'skill_swap',
          entities: [City, User, Skill, Category, RequestEntity],
          synchronize: true,
        }),
        TypeOrmModule.forFeature([City]),
      ],
      controllers: [CitiesController],
      providers: [CitiesService],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        forbidUnknownValues: true,
      }),
    );

    await app.init();

    httpServer = app.getHttpServer() as Server;
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE TABLE "cities" RESTART IDENTITY CASCADE');
  });

  describe('GET /cities', () => {
    it('returns empty array when no cities exist', async () => {
      const res = await request(httpServer).get('/cities').expect(200);
      expect(res.body as CityResponse[]).toEqual([]);
    });

    it('returns cities sorted by name ASC', async () => {
      const repo = dataSource.getRepository(City);
      await repo.save([
        repo.create({ name: 'Москва' }),
        repo.create({ name: 'Казань' }),
        repo.create({ name: 'Архангельск' }),
      ]);

      const res = await request(httpServer).get('/cities').expect(200);
      const names = (res.body as CityResponse[]).map((c) => c.name);
      expect(names).toEqual(['Архангельск', 'Казань', 'Москва']);
    });

    it('returns at most 10 cities even if more exist', async () => {
      const repo = dataSource.getRepository(City);
      await repo.save(
        Array.from({ length: 15 }, (_, i) =>
          repo.create({ name: `Город${String(i).padStart(2, '0')}` }),
        ),
      );

      const res = await request(httpServer).get('/cities').expect(200);
      const body = res.body as CityResponse[];

      expect(body).toHaveLength(10);
      expect(body[0].name).toBe('Город00');
      expect(body[9].name).toBe('Город09');
    });

    it('filters by substring in name, case-insensitive', async () => {
      const repo = dataSource.getRepository(City);
      await repo.save([
        repo.create({ name: 'Москва' }),
        repo.create({ name: 'Подмосковье' }),
        repo.create({ name: 'Казань' }),
      ]);

      const res = await request(httpServer)
        .get('/cities')
        .query({ search: 'МОС' })
        .expect(200);

      const names = (res.body as CityResponse[])
        .map((c) => c.name)
        .sort((a, b) => a.localeCompare(b));

      expect(names).toEqual(['Москва', 'Подмосковье']);
    });

    it('returns [] if search matches nothing', async () => {
      const repo = dataSource.getRepository(City);
      await repo.save([repo.create({ name: 'Москва' })]);

      const res = await request(httpServer)
        .get('/cities')
        .query({ search: 'Новосибирск' })
        .expect(200);

      expect(res.body as CityResponse[]).toEqual([]);
    });

    it('applies search and limit together', async () => {
      const repo = dataSource.getRepository(City);
      await repo.save(
        Array.from({ length: 12 }, (_, i) =>
          repo.create({ name: `Город${String(i).padStart(2, '0')}` }),
        ),
      );

      const res = await request(httpServer)
        .get('/cities')
        .query({ search: 'Город' })
        .expect(200);

      expect(res.body as CityResponse[]).toHaveLength(10);
    });

    it('returns 400 if search exceeds 100 characters', async () => {
      await request(httpServer)
        .get('/cities')
        .query({ search: 'a'.repeat(101) })
        .expect(400);
    });

    it('returns 400 for unknown query parameters (forbidNonWhitelisted)', async () => {
      await request(httpServer)
        .get('/cities')
        .query({ foo: 'bar' })
        .expect(400);
    });

    it('does not expose private user fields in city payload', async () => {
      const repo = dataSource.getRepository(City);
      const [city] = await repo.save([repo.create({ name: 'Москва' })]);

      const res = await request(httpServer).get('/cities').expect(200);

      const item = (res.body as CityResponse[]).find((c) => c.id === city.id);
      expect(item).toEqual({ id: city.id, name: 'Москва' });
    });
  });
});
