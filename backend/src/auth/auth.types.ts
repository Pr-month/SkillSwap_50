import type { Request } from 'express';
import type { UserRole } from '../users/users.enums';
import type { OAuthLoginResult } from './oauth.types';

export interface JwtPayload {
  sub: number;
  email: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  user: JwtPayload;
}

export interface YandexAuthRequest extends Request {
  user: OAuthLoginResult;
}
