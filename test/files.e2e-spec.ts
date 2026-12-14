import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import { join } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { User } from '../src/users/entities/user.entity';

describe('Files (e2e)', () => {
  const maxSize = 2 * 1024 * 1024;
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1kAAAAASUVORK5CYII=',
    'base64',
  );
  const uploadsDirectory = join(process.cwd(), 'public', 'uploads');
  const email = `files-e2e-${randomUUID()}@example.com`;
  const uploadedFiles: string[] = [];

  let app: NestExpressApplication<Server>;
  let database: DataSource | undefined;
  let accessToken: string;

  const http = () => request(app.getHttpServer());
  const upload = () =>
    http().post('/files/upload').set('Authorization', `Bearer ${accessToken}`);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication<Server>>();
    app.useLogger(false);
    app.useStaticAssets(uploadsDirectory, { prefix: '/uploads', index: false });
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
    database = app.get(DataSource);

    const response = await http()
      .post('/auth/register')
      .send({ name: 'Files test', email, password: randomUUID() })
      .expect(201);
    ({ accessToken } = response.body as { accessToken: string });
  }, 30000);

  afterEach(async () => {
    for (const path of uploadedFiles.splice(0)) {
      await rm(path, { force: true });
    }
  });

  afterAll(async () => {
    try {
      if (database?.isInitialized) {
        await database.getRepository(User).delete({ email });
      }
    } finally {
      if (app) await app.close();
    }
  });

  async function uploadPng(buffer: Buffer): Promise<string> {
    const response = await upload()
      .attach('file', buffer, 'original.png')
      .expect(201);
    const { url } = response.body as { url: string };
    const match = /^\/uploads\/([a-f0-9-]{36}\.png)$/.exec(url);
    if (!match) throw new Error(`Unexpected uploaded file URL: ${url}`);
    uploadedFiles.push(join(uploadsDirectory, match[1]));
    return url;
  }

  it('uploads an image and serves its bytes without authentication', async () => {
    const url = await uploadPng(png);

    const response = await http()
      .get(url)
      .expect(200)
      .expect('Content-Type', /image\/png/);

    expect(response.body).toEqual(png);
  });

  it('accepts a file of exactly 2 MiB', async () => {
    const buffer = Buffer.alloc(maxSize);
    png.copy(buffer);

    await expect(uploadPng(buffer)).resolves.toMatch(/^\/uploads\//);
  });

  it('returns 401 for a request without an access token', async () => {
    await http()
      .post('/files/upload')
      .attach('file', png, 'original.png')
      .expect(401);
  });

  it('returns 400 when the multipart field is missing', async () => {
    await upload().expect(400);
  });

  it('returns 400 when the contents do not match an image', async () => {
    await upload()
      .attach('file', Buffer.from('not an image'), 'pretend.png')
      .expect(400);
  });

  it('returns 413 when the size exceeds 2 MiB by one byte', async () => {
    const buffer = Buffer.alloc(maxSize + 1);
    png.copy(buffer);

    await upload().attach('file', buffer, 'large.png').expect(413);
  });
});
