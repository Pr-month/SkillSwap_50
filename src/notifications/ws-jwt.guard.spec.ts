import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { WsJwtGuard, AuthenticatedSocketData } from './ws-jwt.guard';
import { JwtPayload } from '../auth/auth.types';
import { UserRole } from '../users/users.enums';

describe('WsJwtGuard', () => {
  let guard: WsJwtGuard;
  let jwtService: { verifyAsync: jest.Mock };

  const createClient = (token?: string | string[]): Socket =>
    ({
      id: 'client-1',
      handshake: { query: token === undefined ? {} : { token } },
      data: {} as AuthenticatedSocketData,
    }) as unknown as Socket;

  beforeEach(async () => {
    jwtService = { verifyAsync: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [WsJwtGuard, { provide: JwtService, useValue: jwtService }],
    }).compile();

    guard = module.get<WsJwtGuard>(WsJwtGuard);
  });

  it('throws WsException if token is missing', async () => {
    const client = createClient();
    await expect(guard.verify(client)).rejects.toThrow(WsException);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('throws WsException if token is not a string', async () => {
    const client = createClient(['a', 'b']);
    await expect(guard.verify(client)).rejects.toThrow(WsException);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('throws WsException if token is invalid', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('bad token'));
    const client = createClient('bad-token');
    await expect(guard.verify(client)).rejects.toThrow(WsException);
  });

  it('attaches payload to client.data.user and returns it', async () => {
    const payload: JwtPayload = {
      sub: 42,
      email: 'test@test.com',
      role: UserRole.USER,
    };
    jwtService.verifyAsync.mockResolvedValue(payload);
    const client = createClient('valid-token');

    const result = await guard.verify(client);

    expect(result).toEqual(payload);
    expect((client.data as AuthenticatedSocketData).user).toEqual(payload);
    expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid-token');
  });
});
