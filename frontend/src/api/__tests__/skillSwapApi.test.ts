import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { loginUserApi } from '../skillSwapApi';

const API_BASE_URL = (import.meta.env.VITE_SKILLSWAP_API_URL || '/api').replace(/\/+$/, '');

describe('loginUserApi', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('отправляет email и password на POST /auth/login', async () => {
    const response = {
      accessToken: 'access-token',
      user: { id: 1, name: 'Анна', email: 'anna@example.com', role: 'USER' },
    };
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(response),
    });

    const data = await loginUserApi({ email: 'anna@example.com', password: 'password123' });

    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify({ email: 'anna@example.com', password: 'password123' }),
    });
    expect(data).toEqual(response);
  });

  test('возвращает ошибку бэкенда при неуспешном ответе', async () => {
    const error = { statusCode: 401, message: 'Неверный email или пароль' };
    fetchMock.mockResolvedValue({
      ok: false,
      json: vi.fn().mockResolvedValue(error),
    });

    await expect(
      loginUserApi({ email: 'anna@example.com', password: 'password123' }),
    ).rejects.toEqual(error);
  });
});
