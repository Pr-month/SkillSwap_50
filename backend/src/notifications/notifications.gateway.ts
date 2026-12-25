import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import type { SocketWithUser } from './notifications.types';
import { WsJwtGuard } from '../auth/guards/ws-jwt.guard';

@WebSocketGateway({
  cors: { origin: '*' },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(private readonly wsJwtGuard: WsJwtGuard) {}

  async handleConnection(client: SocketWithUser): Promise<void> {
    try {
      const payload = await this.wsJwtGuard.verify(client);
      const userId = payload.sub;

      await client.join(String(userId));

      this.logger.log(`Client ${client.id} connected as user ${userId}`);
    } catch {
      this.logger.warn(`Client ${client.id} disconnected: auth failed`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  notifyUser(userId: number, event: string, payload: unknown): void {
    this.server.to(String(userId)).emit(event, payload);
  }
}
