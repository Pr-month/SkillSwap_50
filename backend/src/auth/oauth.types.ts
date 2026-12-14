import type { User } from '../users/entities/user.entity';
import type { OAuthProvider } from './oauth.enums';

export interface OAuthAuthenticatedResult {
  status: 'authenticated';
  user: User;
}

export interface OAuthLinkRequiredResult {
  status: 'link_required';
  provider: OAuthProvider;
  email: string;
  linkToken: string;
}

export type OAuthLoginResult =
  OAuthAuthenticatedResult | OAuthLinkRequiredResult;

export interface OAuthLinkPayload {
  sub: number;
  provider: OAuthProvider;
  providerId: string;
  email: string;
  purpose: 'oauth-link';
}

export const OAUTH_LINK_TOKEN_AUDIENCE = 'oauth-account-link';
export const OAUTH_LINK_TOKEN_TTL_SECONDS = 10 * 60;
export const OAUTH_ERROR_ACCOUNT_LINK_REQUIRED = 'oauth_account_link_required';
