import type { Socket } from 'socket.io';
import type { JwtPayload } from '../auth/auth.types';

export interface SocketWithUser extends Socket {
  data: {
    user?: JwtPayload;
  };
}
