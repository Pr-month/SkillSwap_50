import { Test, TestingModule } from '@nestjs/testing';
import type { AuthRequest } from '../auth/auth.types';
import { UserRole } from '../users/users.enums';
import { RequestController } from './request.controller';
import { RequestStatus } from './request.enums';
import { RequestService } from './request.service';

describe('RequestController', () => {
  const service = {
    create: jest.fn(),
    findIncoming: jest.fn(),
    findOutgoing: jest.fn(),
    updateStatus: jest.fn(),
    remove: jest.fn(),
  };
  const req = {
    user: { sub: 7, email: 'user@example.com', role: UserRole.ADMIN },
  } as AuthRequest;

  let controller: RequestController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RequestController],
      providers: [{ provide: RequestService, useValue: service }],
    }).compile();

    controller = module.get<RequestController>(RequestController);
  });

  it('creates a request on behalf of the authenticated user', async () => {
    const dto = { offeredSkillId: 11, requestedSkillId: 12 };
    const created = { id: 10 };
    service.create.mockResolvedValue(created);

    await expect(controller.create(dto, req)).resolves.toBe(created);
    expect(service.create).toHaveBeenCalledWith(req.user.sub, dto);
  });

  it.each(['findIncoming', 'findOutgoing'] as const)(
    '%s uses the authenticated user ID',
    async (method) => {
      const requests = [{ id: 10 }];
      service[method].mockResolvedValue(requests);

      await expect(controller[method](req)).resolves.toBe(requests);
      expect(service[method]).toHaveBeenCalledWith(req.user.sub);
    },
  );

  it('forwards the actor, request ID and requested status', async () => {
    const dto = { status: RequestStatus.ACCEPTED };
    const updated = { id: 10, status: dto.status };
    service.updateStatus.mockResolvedValue(updated);

    await expect(controller.updateStatus(10, dto, req)).resolves.toBe(updated);
    expect(service.updateStatus).toHaveBeenCalledWith(
      req.user.sub,
      10,
      dto.status,
    );
  });

  it('passes the authenticated user ID and role to the deletion service', async () => {
    const deleted = { id: 10 };
    service.remove.mockResolvedValue(deleted);

    await expect(controller.remove(10, req)).resolves.toBe(deleted);
    expect(service.remove).toHaveBeenCalledWith(
      10,
      req.user.sub,
      req.user.role,
    );
  });
});
