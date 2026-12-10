import type { Request } from 'express';
import { YandexOAuthStateStore } from './yandex-oauth-state.store';

describe('YandexOAuthStateStore', () => {
  const cookie = jest.fn();
  const clearCookie = jest.fn();
  const store = new YandexOAuthStateStore();

  const request = (
    headers: Request['headers'] = {},
    response: { cookie: jest.Mock; clearCookie: jest.Mock } | undefined = {
      cookie,
      clearCookie,
    },
  ) => ({ headers, res: response }) as unknown as Request;

  beforeEach(() => jest.clearAllMocks());

  it('сохраняет state в httpOnly-куке', () => {
    let state: string | undefined;

    store.store(request(), (error, value) => {
      expect(error).toBeNull();
      state = value;
    });

    expect(state).toEqual(expect.any(String));
    expect(cookie).toHaveBeenCalledWith(
      'yandex_oauth_state',
      state,
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/auth/yandex',
      }),
    );
  });

  it('принимает совпадающий state и удаляет куку', () => {
    let valid: boolean | undefined;

    store.verify(
      request({ cookie: 'yandex_oauth_state=state-value' }),
      'state-value',
      (error, result) => {
        expect(error).toBeNull();
        valid = result;
      },
    );

    expect(valid).toBe(true);
    expect(clearCookie).toHaveBeenCalledWith('yandex_oauth_state', {
      path: '/auth/yandex',
    });
  });

  it.each([
    ['без куки', undefined, 'state-value'],
    ['без state в callback', 'yandex_oauth_state=state-value', undefined],
    ['с чужим state', 'yandex_oauth_state=state-value', 'other-value'],
  ])('отклоняет запрос %s', (_label, cookieHeader, providedState) => {
    let valid: boolean | undefined;

    store.verify(
      request(cookieHeader ? { cookie: cookieHeader } : {}),
      providedState,
      (error, result) => {
        expect(error).toBeNull();
        valid = result;
      },
    );

    expect(valid).toBe(false);
  });
});
