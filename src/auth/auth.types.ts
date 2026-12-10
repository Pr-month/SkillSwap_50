import type { Request } from 'express';
import type { UserRole } from '../users/users.enums';
import type { User } from '../users/entities/user.entity';

export interface JwtPayload {
  sub: number;
  email: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  user: JwtPayload;
}

export interface YandexAuthRequest extends Request {
  user: User;
}
