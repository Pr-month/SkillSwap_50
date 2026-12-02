import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { JwtPayload } from '../auth/auth.types';

export interface AuthenticatedSocketData {
  user?: JwtPayload;
}

@Injectable()
export class WsJwtGuard {
  private readonly logger = new Logger(WsJwtGuard.name);

  constructor(private readonly jwtService: JwtService) {}

  async verify(client: Socket): Promise<JwtPayload> {
    const token = client.handshake.query?.token;

    if (typeof token !== 'string' || !token) {
      throw new WsException('Unauthorized: no token provided');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      (client.data as AuthenticatedSocketData).user = payload;
      return payload;
    } catch (error) {
      this.logger.warn(
        `WS auth failed for client ${client.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new WsException('Unauthorized: invalid token');
    }
  }
}
