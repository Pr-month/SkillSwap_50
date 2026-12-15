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
    document.cookie = 'accessToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    document.cookie = 'accessToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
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

  test('передаёт accessToken в Authorization с префиксом Bearer при обновлении профиля', async () => {
    document.cookie = 'accessToken=profile-token; path=/';
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ user: {} }), { status: 200 }));

    await updateProfileApi(profileData);

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer profile-token',
    });
  });

  test('передаёт Bearer-токен в запросе каталога', async () => {
    document.cookie = 'accessToken=catalog-token; path=/';
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [], total: 0, offset: 0, limit: 10 }), {
        status: 200,
      }),
    );

    await getSkillsApi();

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer catalog-token',
    });
  });

  test('открывает каталог без токена: запрос уходит без Authorization', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [], total: 0, offset: 0, limit: 10 }), {
        status: 200,
      }),
    );

    await expect(getSkillsApi()).resolves.toEqual({
      skills: [],
      total: 0,
      offset: 0,
      limit: 10,
    });

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(options.headers).not.toHaveProperty('Authorization');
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
