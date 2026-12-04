import { Test, TestingModule } from '@nestjs/testing';
import type { AuthRequest } from '../auth/auth.types';
import { UsersController } from './users.controller';
import { UserRole } from './users.enums';
import { UsersService } from './users.service';

describe('UsersController', () => {
  const service = {
    findAll: jest.fn(),
    findMe: jest.fn(),
    update: jest.fn(),
    updatePassword: jest.fn(),
  };
  const req = {
    user: { sub: 7, email: 'user@example.com', role: UserRole.USER },
  } as AuthRequest;

  let controller: UsersController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: service }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('returns the profile list from the service', async () => {
    const profiles = [{ id: req.user.sub, name: 'User' }];
    service.findAll.mockResolvedValue(profiles);

    await expect(controller.findAll()).resolves.toBe(profiles);
    expect(service.findAll).toHaveBeenCalledWith();
  });

  it('uses the authenticated user ID to fetch their profile', async () => {
    const profile = { id: req.user.sub, name: 'User' };
    service.findMe.mockResolvedValue(profile);

    await expect(controller.findMe(req)).resolves.toBe(profile);
    expect(service.findMe).toHaveBeenCalledWith(req.user.sub);
  });

  it('forwards profile changes for the authenticated user', async () => {
    const dto = { name: 'Updated name' };
    const profile = { id: req.user.sub, ...dto };
    service.update.mockResolvedValue(profile);

    await expect(controller.update(req, dto)).resolves.toBe(profile);
    expect(service.update).toHaveBeenCalledWith(req.user.sub, dto);
  });

  it('forwards the password change for the authenticated user', async () => {
    const dto = {
      currentPassword: 'old-password',
      newPassword: 'new-password',
    };
    service.updatePassword.mockResolvedValue(undefined);

    await expect(controller.updatePassword(req, dto)).resolves.toBeUndefined();
    expect(service.updatePassword).toHaveBeenCalledWith(req.user.sub, dto);
  });
});
