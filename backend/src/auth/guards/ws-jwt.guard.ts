import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import type { SocketWithUser } from '../../notifications/notifications.types';
import type { JwtPayload } from '../auth.types';

@Injectable()
export class WsJwtGuard implements CanActivate {
  private readonly logger = new Logger(WsJwtGuard.name);

  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<SocketWithUser>();
    await this.verify(client);
    return true;
  }

  async verify(client: SocketWithUser): Promise<JwtPayload> {
    const token = client.handshake.query?.token;

    if (typeof token !== 'string' || !token) {
      throw new WsException('Unauthorized: no token provided');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      client.data.user = payload;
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
