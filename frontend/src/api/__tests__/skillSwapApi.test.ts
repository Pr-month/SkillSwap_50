import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getSkillsApi, loginUserApi, updateProfileApi } from '../skillSwapApi';
import type { TUpdateProfileData } from '../skillSwapApi';

const API_BASE_URL = (import.meta.env.VITE_SKILLSWAP_API_URL || '/api').replace(/\/+$/, '');

const profileData: TUpdateProfileData = {
  name: 'Анна',
  birthdate: '1990-01-01T00:00:00.000Z',
  gender: 'Женский',
  city: 'Москва',
  description: 'Описание',
};

describe('skillSwapApi', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('возвращает тело успешного ответа как есть, без success и data', async () => {
    const body = [{ category: 'Бизнес и карьера', subcategory: 'Продажи и переговоры', subcategoryId: 'bc003' }];
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));

    await expect(getSkillsApi()).resolves.toEqual(body);
  });

  test('не вызывает json() для ответа с пустым телом', async () => {
    const json = vi.fn();
    const text = vi.fn().mockResolvedValue('');
    fetchMock.mockResolvedValue({ ok: true, status: 200, text, json } as unknown as Response);

    await expect(updateProfileApi(profileData)).resolves.toBeUndefined();
    expect(json).not.toHaveBeenCalled();
  });

  test('не вызывает json() для ответа 204', async () => {
    const json = vi.fn();
    fetchMock.mockResolvedValue({ ok: true, status: 204, json } as unknown as Response);

    await expect(updateProfileApi(profileData)).resolves.toBeUndefined();
    expect(json).not.toHaveBeenCalled();
  });

  test('отклоняет запрос с телом ошибки бэкенда при res.ok = false', async () => {
    const error = { statusCode: 401, message: 'Неверный email или пароль' };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(error), { status: 401 }));

    await expect(loginUserApi({ email: 'anna@example.com', password: 'password123' })).rejects.toEqual(
      error,
    );
  });

  test('возвращает тело ответа, если у response нет метода text()', async () => {
    const body = { accessToken: 'token', user: { id: 1, name: 'Анна' } };
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(body),
    });

    await expect(loginUserApi({ email: 'anna@example.com', password: 'password123' })).resolves.toEqual(
      body,
    );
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
