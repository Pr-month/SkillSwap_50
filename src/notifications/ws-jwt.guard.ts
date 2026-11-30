import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { JwtPayload } from '../auth/auth.types';

interface SocketWithUser extends Socket {
  data: {
    user?: JwtPayload;
  };
}

@Injectable()
export class WsJwtGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<SocketWithUser>();
    const token = client.handshake.query?.token;

    if (typeof token !== 'string' || !token) {
      throw new WsException('Unauthorized: no token provided');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      client.data.user = payload;
      return true;
    } catch {
      throw new WsException('Unauthorized: invalid token');
    }
  }
}
