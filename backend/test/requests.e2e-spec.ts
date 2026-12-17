import 'dotenv/config';
import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Server } from 'http';
import { Request as ExpressRequest } from 'express';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest');

import { RequestController } from '../src/request/request.controller';
import { RequestService } from '../src/request/request.service';
import { Request as RequestEntity } from '../src/request/entities/request.entity';
import { RequestStatus } from '../src/request/request.enums';
import { User } from '../src/users/entities/user.entity';
import { UserRole } from '../src/users/users.enums';
import { Skill } from '../src/skills/entities/skill.entity';
import { Category } from '../src/categories/entities/category.entity';
import { City } from '../src/cities/entities/city.entity';
import { NotificationsGateway } from '../src/notifications/notifications.gateway';
import { MailService } from '../src/mail/mail.service';
import { AccessTokenGuard } from '../src/auth/access-token.guard';

jest.setTimeout(30000);

jest.mock('@nestjs/passport', () => ({
  AuthGuard: () => class MockAuthGuard {},
  PassportModule: { register: () => ({ module: class {} }) },
}));

jest.mock('../src/notifications/notifications.gateway', () => ({
  NotificationsGateway: class NotificationsGateway {},
}));

interface RequestResponse {
  id: number;
  status: RequestStatus;
  isRead: boolean;
  sender: { id: number };
  receiver: { id: number };
  offeredSkill: { id: number };
  requestedSkill: { id: number };
}

describe('Requests (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let httpServer: Server;
  const notifyUser = jest.fn();
  const sendNewRequestNotification = jest.fn();
  const sendRequestStatusNotification = jest.fn();

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: process.env.DB_HOST ?? 'localhost',
          port: Number(process.env.DB_PORT) || 5432,
          username: process.env.DB_USER ?? 'postgres',
          password: process.env.DB_PASSWORD ?? 'postgres',
          database: process.env.DB_NAME ?? 'skillswap',
          entities: [RequestEntity, User, Skill, Category, City],
          synchronize: true,
        }),
        TypeOrmModule.forFeature([RequestEntity, User, Skill, Category]),
      ],
      controllers: [RequestController],
      providers: [
        RequestService,
        { provide: NotificationsGateway, useValue: { notifyUser } },
        {
          provide: MailService,
          useValue: {
            sendNewRequestNotification,
            sendRequestStatusNotification,
          },
        },
      ],
    })
      .overrideGuard(AccessTokenGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext): boolean => {
          const req = ctx
            .switchToHttp()
            .getRequest<ExpressRequest & { user?: unknown }>();
          const userId = req.headers['x-test-user-id'];
          if (typeof userId !== 'string') {
            throw new UnauthorizedException();
          }
          const role = req.headers['x-test-user-role'];
          req.user = {
            sub: Number(userId),
            role: typeof role === 'string' ? role : UserRole.USER,
          };
          return true;
        },
      })
      .compile();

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
    await dataSource.query(
      'TRUNCATE TABLE "requests", "skills", "categories", "users" RESTART IDENTITY CASCADE',
    );
    notifyUser.mockClear();
    sendNewRequestNotification.mockClear();
    sendRequestStatusNotification.mockClear();
  });

  async function seedTwoUsersWithSkills() {
    const userRepo = dataSource.getRepository(User);
    const categoryRepo = dataSource.getRepository(Category);
    const skillRepo = dataSource.getRepository(Skill);

    const [userA, userB] = await userRepo.save([
      userRepo.create({
        name: 'A',
        email: 'a@example.com',
        password: 'hashed',
        role: UserRole.USER,
      }),
      userRepo.create({
        name: 'B',
        email: 'b@example.com',
        password: 'hashed',
        role: UserRole.USER,
      }),
    ]);
    const category = await categoryRepo.save(
      categoryRepo.create({ name: 'Music' }),
    );
    const [skillA, skillB] = await skillRepo.save([
      skillRepo.create({ title: 'Guitar', category, owner: userA, images: [] }),
      skillRepo.create({ title: 'Piano', category, owner: userB, images: [] }),
    ]);
    return { userA, userB, category, skillA, skillB };
  }

  // ---------- POST /requests ----------
  describe('POST /requests', () => {
    it('creates request in pending status, isRead=false, notifies receiver', async () => {
      const { userA, userB, skillA, skillB } = await seedTwoUsersWithSkills();

      const res = await request(httpServer)
        .post('/requests')
        .set('x-test-user-id', String(userA.id))
        .send({ offeredSkillId: skillA.id, requestedSkillId: skillB.id })
        .expect(201);

      const body = res.body as RequestResponse;
      expect(body.status).toBe(RequestStatus.PENDING);
      expect(body.isRead).toBe(false);
      expect(body.sender.id).toBe(userA.id);
      expect(body.receiver.id).toBe(userB.id);
      expect(body.offeredSkill.id).toBe(skillA.id);
      expect(body.requestedSkill.id).toBe(skillB.id);

      expect(notifyUser).toHaveBeenCalledTimes(1);
      expect(notifyUser).toHaveBeenCalledWith(
        userB.id,
        'notificateNewRequest',
        expect.objectContaining({ requestId: body.id }),
      );
      expect(sendNewRequestNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: body.id,
          receiver: expect.objectContaining({ email: userB.email }) as unknown,
        }),
      );
    });

    it('returns 401 without auth', async () => {
      await request(httpServer)
        .post('/requests')
        .send({ offeredSkillId: 1, requestedSkillId: 2 })
        .expect(401);
    });

    it('returns 400 when offeredSkillId === requestedSkillId', async () => {
      const { userA, skillA } = await seedTwoUsersWithSkills();

      await request(httpServer)
        .post('/requests')
        .set('x-test-user-id', String(userA.id))
        .send({ offeredSkillId: skillA.id, requestedSkillId: skillA.id })
        .expect(400);
    });

    it('returns 403 if offered skill belongs to another user', async () => {
      const { userA, skillA, skillB } = await seedTwoUsersWithSkills();

      await request(httpServer)
        .post('/requests')
        .set('x-test-user-id', String(userA.id))
        .send({ offeredSkillId: skillB.id, requestedSkillId: skillA.id })
        .expect(403);
    });

    it('returns 404 if offered skill does not exist', async () => {
      const { userA, skillB } = await seedTwoUsersWithSkills();

      await request(httpServer)
        .post('/requests')
        .set('x-test-user-id', String(userA.id))
        .send({ offeredSkillId: 9999, requestedSkillId: skillB.id })
        .expect(404);
    });

    it('returns 400 for invalid body (extra field / forbidNonWhitelisted)', async () => {
      const { userA, skillA, skillB } = await seedTwoUsersWithSkills();

      await request(httpServer)
        .post('/requests')
        .set('x-test-user-id', String(userA.id))
        .send({
          offeredSkillId: skillA.id,
          requestedSkillId: skillB.id,
          receiverId: 99,
        })
        .expect(400);
    });
  });

  // ---------- GET /requests/incoming ----------
  describe('GET /requests/incoming', () => {
    it('returns only pending/inProgress requests where I am receiver', async () => {
      const { userA, userB, skillA, skillB } = await seedTwoUsersWithSkills();
      const requestRepo = dataSource.getRepository(RequestEntity);

      const pending = await requestRepo.save(
        requestRepo.create({
          sender: userA,
          receiver: userB,
          offeredSkill: skillA,
          requestedSkill: skillB,
          status: RequestStatus.PENDING,
        }),
      );
      const inProgress = await requestRepo.save(
        requestRepo.create({
          sender: userA,
          receiver: userB,
          offeredSkill: skillA,
          requestedSkill: skillB,
          status: RequestStatus.IN_PROGRESS,
        }),
      );
      // excluded: accepted (B receiver), pending (B sender)
      await requestRepo.save([
        requestRepo.create({
          sender: userA,
          receiver: userB,
          offeredSkill: skillA,
          requestedSkill: skillB,
          status: RequestStatus.ACCEPTED,
        }),
        requestRepo.create({
          sender: userB,
          receiver: userA,
          offeredSkill: skillB,
          requestedSkill: skillA,
          status: RequestStatus.PENDING,
        }),
      ]);

      const res = await request(httpServer)
        .get('/requests/incoming')
        .set('x-test-user-id', String(userB.id))
        .expect(200);

      const body = res.body as RequestResponse[];
      const ids = body.map((r) => r.id).sort((a, b) => a - b);
      expect(ids).toEqual([pending.id, inProgress.id].sort((a, b) => a - b));
      // relations loaded
      expect(body[0].sender.id).toBeDefined();
      expect(body[0].offeredSkill.id).toBeDefined();
      expect(body[0].requestedSkill.id).toBeDefined();
    });

    it('returns 401 without auth', async () => {
      await request(httpServer).get('/requests/incoming').expect(401);
    });
  });

  // ---------- GET /requests/outgoing ----------
  describe('GET /requests/outgoing', () => {
    it('returns only pending/inProgress requests where I am sender', async () => {
      const { userA, userB, skillA, skillB } = await seedTwoUsersWithSkills();
      const requestRepo = dataSource.getRepository(RequestEntity);

      const pending = await requestRepo.save(
        requestRepo.create({
          sender: userA,
          receiver: userB,
          offeredSkill: skillA,
          requestedSkill: skillB,
          status: RequestStatus.PENDING,
        }),
      );
      // excluded: rejected (A sender), pending (A receiver)
      await requestRepo.save([
        requestRepo.create({
          sender: userA,
          receiver: userB,
          offeredSkill: skillA,
          requestedSkill: skillB,
          status: RequestStatus.REJECTED,
        }),
        requestRepo.create({
          sender: userB,
          receiver: userA,
          offeredSkill: skillB,
          requestedSkill: skillA,
          status: RequestStatus.PENDING,
        }),
      ]);

      const res = await request(httpServer)
        .get('/requests/outgoing')
        .set('x-test-user-id', String(userA.id))
        .expect(200);

      const body = res.body as RequestResponse[];
      expect(body).toHaveLength(1);
      expect(body[0].id).toBe(pending.id);
      expect(body[0].receiver.id).toBe(userB.id);
    });

    it('returns 401 without auth', async () => {
      await request(httpServer).get('/requests/outgoing').expect(401);
    });
  });

  // ---------- PATCH /requests/:id ----------
  describe('PATCH /requests/:id', () => {
    async function seedPendingRequest() {
      const { userA, userB, skillA, skillB } = await seedTwoUsersWithSkills();
      const requestRepo = dataSource.getRepository(RequestEntity);
      const req = await requestRepo.save(
        requestRepo.create({
          sender: userA,
          receiver: userB,
          offeredSkill: skillA,
          requestedSkill: skillB,
          status: RequestStatus.PENDING,
        }),
      );
      return { req, userA, userB };
    }

    it('receiver can accept: status→accepted, isRead=true, sender notified', async () => {
      const { req, userA, userB } = await seedPendingRequest();

      const res = await request(httpServer)
        .patch(`/requests/${req.id}`)
        .set('x-test-user-id', String(userB.id))
        .send({ status: RequestStatus.ACCEPTED })
        .expect(200);

      const body = res.body as RequestResponse;
      expect(body.status).toBe(RequestStatus.ACCEPTED);
      expect(body.isRead).toBe(true);
      expect(notifyUser).toHaveBeenCalledWith(
        userA.id,
        'notificateRequestAccepted',
        expect.objectContaining({ requestId: req.id }),
      );
      expect(sendRequestStatusNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: req.id,
          sender: expect.objectContaining({ email: userA.email }) as unknown,
          status: 'accepted',
        }),
      );
    });

    it('receiver can reject: status→rejected, isRead=true, sender notified', async () => {
      const { req, userA, userB } = await seedPendingRequest();

      const res = await request(httpServer)
        .patch(`/requests/${req.id}`)
        .set('x-test-user-id', String(userB.id))
        .send({ status: RequestStatus.REJECTED })
        .expect(200);

      const body = res.body as RequestResponse;
      expect(body.status).toBe(RequestStatus.REJECTED);
      expect(body.isRead).toBe(true);
      expect(notifyUser).toHaveBeenCalledWith(
        userA.id,
        'notificateRequestRejected',
        expect.objectContaining({ requestId: req.id }),
      );
      expect(sendRequestStatusNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: req.id,
          sender: expect.objectContaining({ email: userA.email }) as unknown,
          status: 'rejected',
        }),
      );
    });

    it('returns 403 if sender tries to update', async () => {
      const { req, userA } = await seedPendingRequest();

      await request(httpServer)
        .patch(`/requests/${req.id}`)
        .set('x-test-user-id', String(userA.id))
        .send({ status: RequestStatus.ACCEPTED })
        .expect(403);
    });

    it('returns 400 if request is not in pending status', async () => {
      const { req, userB } = await seedPendingRequest();
      const requestRepo = dataSource.getRepository(RequestEntity);
      await requestRepo.update(req.id, { status: RequestStatus.ACCEPTED });

      await request(httpServer)
        .patch(`/requests/${req.id}`)
        .set('x-test-user-id', String(userB.id))
        .send({ status: RequestStatus.REJECTED })
        .expect(400);
    });

    it('returns 400 for invalid status value', async () => {
      const { req, userB } = await seedPendingRequest();

      await request(httpServer)
        .patch(`/requests/${req.id}`)
        .set('x-test-user-id', String(userB.id))
        .send({ status: RequestStatus.PENDING })
        .expect(400);
    });

    it('returns 404 for non-existent request', async () => {
      const { userB } = await seedTwoUsersWithSkills();

      await request(httpServer)
        .patch('/requests/9999')
        .set('x-test-user-id', String(userB.id))
        .send({ status: RequestStatus.ACCEPTED })
        .expect(404);
    });

    it('returns 401 without auth', async () => {
      await request(httpServer)
        .patch('/requests/1')
        .send({ status: RequestStatus.ACCEPTED })
        .expect(401);
    });
  });

  // ---------- DELETE /requests/:id ----------
  describe('DELETE /requests/:id', () => {
    async function seedPendingRequest() {
      const { userA, userB, skillA, skillB } = await seedTwoUsersWithSkills();
      const requestRepo = dataSource.getRepository(RequestEntity);
      const req = await requestRepo.save(
        requestRepo.create({
          sender: userA,
          receiver: userB,
          offeredSkill: skillA,
          requestedSkill: skillB,
          status: RequestStatus.PENDING,
        }),
      );
      return { req, userA, userB };
    }

    it('sender can delete own request', async () => {
      const { req, userA } = await seedPendingRequest();
      const requestRepo = dataSource.getRepository(RequestEntity);

      const res = await request(httpServer)
        .delete(`/requests/${req.id}`)
        .set('x-test-user-id', String(userA.id))
        .expect(200);

      expect((res.body as { id: number }).id).toBe(req.id);
      expect(await requestRepo.findOneBy({ id: req.id })).toBeNull();
    });

    it('returns 403 if user is neither sender nor admin', async () => {
      const { req, userB } = await seedPendingRequest();

      await request(httpServer)
        .delete(`/requests/${req.id}`)
        .set('x-test-user-id', String(userB.id))
        .expect(403);
    });

    it('admin can delete any request (role from JWT payload)', async () => {
      const { req, userB } = await seedPendingRequest();
      const requestRepo = dataSource.getRepository(RequestEntity);

      await request(httpServer)
        .delete(`/requests/${req.id}`)
        .set('x-test-user-id', String(userB.id))
        .set('x-test-user-role', UserRole.ADMIN)
        .expect(200);

      expect(await requestRepo.findOneBy({ id: req.id })).toBeNull();
    });

    it('returns 404 for non-existent request', async () => {
      const { userA } = await seedTwoUsersWithSkills();

      await request(httpServer)
        .delete('/requests/9999')
        .set('x-test-user-id', String(userA.id))
        .expect(404);
    });

    it('returns 401 without auth', async () => {
      await request(httpServer).delete('/requests/1').expect(401);
    });
  });
});
