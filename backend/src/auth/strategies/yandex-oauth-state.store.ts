import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

const STATE_COOKIE = 'yandex_oauth_state';
const STATE_COOKIE_PATH = '/auth/yandex';
const STATE_TTL_MS = 10 * 60 * 1000;

type StoreCallback = (error: Error | null, state?: string) => void;
type VerifyCallback = (
  error: Error | null,
  valid: boolean,
  info?: { message: string },
) => void;

/**
 * Хранит state OAuth-запроса в httpOnly-куке.
 * Защищает callback от login CSRF без серверной сессии.
 */
export class YandexOAuthStateStore {
  store(req: Request, done: StoreCallback): void {
    const response = req.res;

    if (!response) {
      done(new Error('Не удалось сохранить state OAuth-запроса'));
      return;
    }

    const state = randomBytes(32).toString('base64url');
    response.cookie(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: STATE_TTL_MS,
      path: STATE_COOKIE_PATH,
    });
    done(null, state);
  }

  verify(
    req: Request,
    providedState: string | undefined,
    done: VerifyCallback,
  ): void {
    const expectedState = this.readCookie(req.headers.cookie);
    req.res?.clearCookie(STATE_COOKIE, { path: STATE_COOKIE_PATH });

    if (
      !expectedState ||
      typeof providedState !== 'string' ||
      providedState.length === 0 ||
      !this.isEqual(expectedState, providedState)
    ) {
      done(null, false, {
        message: 'Не удалось проверить state OAuth-запроса',
      });
      return;
    }

    done(null, true);
  }

  private readCookie(header: string | undefined): string | undefined {
    if (!header) {
      return undefined;
    }

    for (const part of header.split(';')) {
      const [name, ...valueParts] = part.trim().split('=');

      if (name === STATE_COOKIE) {
        try {
          return decodeURIComponent(valueParts.join('='));
        } catch {
          return undefined;
        }
      }
    }

    return undefined;
  }

  private isEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);

    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }
}
