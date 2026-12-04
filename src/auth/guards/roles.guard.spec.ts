import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../users/users.enums';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

const handler = () => undefined;
class TestController {}

const makeContext = (user?: { role: UserRole }): ExecutionContext =>
  ({
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const getAllAndOverride = jest.fn();
  const reflector = { getAllAndOverride } as unknown as Reflector;
  const guard = new RolesGuard(reflector);

  beforeEach(() => jest.clearAllMocks());

  it('роли на эндпоинте не заданы -> доступ открыт', () => {
    getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(makeContext())).toBe(true);
  });

  it('роль пользователя входит в разрешенные -> true', () => {
    getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

    expect(guard.canActivate(makeContext({ role: UserRole.ADMIN }))).toBe(true);
  });

  it('роль пользователя не входит в разрешенные -> false', () => {
    getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

    expect(guard.canActivate(makeContext({ role: UserRole.USER }))).toBe(false);
  });

  it('роли заданы, но пользователя в запросе нет -> false', () => {
    getAllAndOverride.mockReturnValue([UserRole.USER]);

    expect(guard.canActivate(makeContext())).toBe(false);
  });

  it('роли ищутся по ключу ROLES_KEY в обработчике и контроллере', () => {
    getAllAndOverride.mockReturnValue(undefined);

    guard.canActivate(makeContext());

    expect(getAllAndOverride).toHaveBeenCalledWith(ROLES_KEY, [
      handler,
      TestController,
    ]);
  });
});
