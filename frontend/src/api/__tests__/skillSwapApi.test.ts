import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  deleteRequestApi,
  createRequestApi,
  deleteSkillApi,
  getCitiesApi,
  getCurrentUserApi,
  getIncomingRequestsApi,
  getOutgoingRequestsApi,
  getSimilarUsersApi,
  getSkillByIdApi,
  getSkillsByAuthorApi,
  getSkillsApi,
  getSkillsByAuthorApi,
  getUserByIdApi,
  getUsersApi,
  loginUserApi,
  logoutUserApi,
  removeSkillFromFavoriteApi,
  registerUserApi,
  updateSkillApi,
  updateProfileApi,
  uploadImageApi,
  uploadImagesApi,
} from '../skillSwapApi';
import type { TUpdateProfileData } from '../skillSwapApi';
import { SESSION_EXPIRED_EVENT } from '@/shared/utils/session';

const API_BASE_URL = (import.meta.env.VITE_SKILLSWAP_API_URL || '/api').replace(/\/+$/, '');

const profileData: TUpdateProfileData = {
  name: 'Анна',
};

describe('skillSwapApi', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    document.cookie = 'accessToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    document.cookie = 'accessToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test('возвращает тело успешного ответа как есть, без success и data', async () => {
    const body = [
      { category: 'Бизнес и карьера', subcategory: 'Продажи и переговоры', subcategoryId: 'bc003' },
    ];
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

    await expect(
      loginUserApi({ email: 'anna@example.com', password: 'password123' }),
    ).rejects.toEqual(error);
  });

  test('возвращает тело ответа, если у response нет метода text()', async () => {
    const body = { accessToken: 'token', user: { id: 1, name: 'Анна' } };
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(body),
    });

    await expect(
      loginUserApi({ email: 'anna@example.com', password: 'password123' }),
    ).resolves.toEqual(body);
  });

  test('передаёт accessToken в Authorization с префиксом Bearer при обновлении профиля', async () => {
    document.cookie = 'accessToken=profile-token; path=/';
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: 1, name: 'Анна' }), { status: 200 }),
    );

    await updateProfileApi(profileData);

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer profile-token',
    });
  });

  test('отправляет на PATCH /users/me только переданные поля профиля', async () => {
    document.cookie = 'accessToken=profile-token; path=/';
    const changes: TUpdateProfileData = {
      name: 'Анна',
      about: 'Новое описание',
      birthdate: '1990-01-01',
      gender: 'FEMALE',
      cityId: 42,
    };
    const updatedUser = {
      id: 1,
      name: 'Анна',
      email: 'anna@example.com',
      about: 'Новое описание',
      birthdate: '1990-01-01',
      city: { id: 42, name: 'Казань' },
      gender: 'FEMALE',
      avatar: null,
    };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(updatedUser), { status: 200 }));

    await expect(updateProfileApi(changes)).resolves.toEqual(updatedUser);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/users/me`);
    expect(options.method).toBe('PATCH');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer profile-token',
      'Content-Type': 'application/json;charset=utf-8',
    });
    expect(JSON.parse(String(options.body))).toEqual(changes);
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

  test('читает навыки автора со всех страниц GET /skills', async () => {
    document.cookie = 'accessToken=my-skills-token; path=/';
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: index + 1,
      name: `Навык ${index + 1}`,
      description: 'Описание навыка',
      skillImages: null,
      authorId: index === 0 ? 7 : 8,
      likedByUserIds: [],
    }));
    const secondPage = {
      id: 101,
      name: 'Последний навык',
      description: 'Описание навыка',
      skillImages: null,
      authorId: 7,
      likedByUserIds: [],
    };
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ skills: firstPage, total: 101, offset: 0, limit: 100 }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ skills: [secondPage], total: 101, offset: 100, limit: 100 }),
          { status: 200 },
        ),
      );

    await expect(getSkillsByAuthorApi(7)).resolves.toEqual([firstPage[0], secondPage]);

    const [firstUrl, firstOptions] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [secondUrl] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(firstUrl).toBe(`${API_BASE_URL}/skills?offset=0&limit=100`);
    expect(secondUrl).toBe(`${API_BASE_URL}/skills?offset=100&limit=100`);
    expect(firstOptions.headers).toMatchObject({
      Authorization: 'Bearer my-skills-token',
    });
  });

  test('не запрашивает навыки без id автора', async () => {
    await expect(getSkillsByAuthorApi('')).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('получает навык по id из конверта skills', async () => {
    const skill = {
      id: 42,
      name: 'Игра на барабанах',
      description: 'Учу играть с нуля',
      skillImages: ['/uploads/drums.jpg'],
      authorId: 7,
      likedByUserIds: [],
    };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [skill], total: 1, offset: 0, limit: 1 }), {
        status: 200,
      }),
    );

    await expect(getSkillByIdApi(42)).resolves.toEqual(skill);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/skills/42`);
    expect(options.headers).not.toHaveProperty('Authorization');
  });

  test('отклоняет ответ GET /skills/:id с пустым списком', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [], total: 0, offset: 0, limit: 1 }), {
        status: 200,
      }),
    );

    await expect(getSkillByIdApi(42)).rejects.toThrow('Навык не найден');
  });

  test('отклоняет ответ GET /skills/:id со статусом 404', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ statusCode: 404, message: 'Навык не найден' }), {
        status: 404,
      }),
    );

    await expect(getSkillByIdApi(42)).rejects.toEqual({
      statusCode: 404,
      message: 'Навык не найден',
    });
  });

  test('убирает навык из избранного по DELETE /skills/:id/favorite', async () => {
    document.cookie = 'accessToken=favorite-token; path=/';
    const skill = {
      id: 42,
      name: 'Игра на барабанах',
      description: null,
      skillImages: null,
      authorId: 7,
      likedByUserIds: [],
    };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [skill], total: 1, offset: 0, limit: 1 }), {
        status: 200,
      }),
    );

    await expect(removeSkillFromFavoriteApi(42)).resolves.toEqual(skill);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/skills/42/favorite`);
    expect(options.method).toBe('DELETE');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer favorite-token',
    });
  });

  test('отклоняет ответ DELETE /skills/:id/favorite с пустым списком', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [], total: 0, offset: 0, limit: 1 }), {
        status: 200,
      }),
    );

    await expect(removeSkillFromFavoriteApi(42)).rejects.toThrow(
      'Не удалось убрать навык из избранного',
    );
  });

  test('читает навыки автора со всех страниц GET /skills', async () => {
    document.cookie = 'accessToken=my-skills-token; path=/';
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: index + 1,
      name: `Навык ${index + 1}`,
      description: 'Описание навыка',
      skillImages: null,
      authorId: index === 0 ? 7 : 8,
      likedByUserIds: [],
    }));
    const secondPage = {
      id: 101,
      name: 'Последний навык',
      description: 'Описание навыка',
      skillImages: null,
      authorId: 7,
      likedByUserIds: [],
    };
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ skills: firstPage, total: 101, offset: 0, limit: 100 }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ skills: [secondPage], total: 101, offset: 100, limit: 100 }),
          { status: 200 },
        ),
      );

    await expect(getSkillsByAuthorApi(7)).resolves.toEqual([firstPage[0], secondPage]);

    const [firstUrl, firstOptions] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [secondUrl] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(firstUrl).toBe(`${API_BASE_URL}/skills?offset=0&limit=100`);
    expect(secondUrl).toBe(`${API_BASE_URL}/skills?offset=100&limit=100`);
    expect(firstOptions.headers).toMatchObject({
      Authorization: 'Bearer my-skills-token',
    });
  });

  test('не запрашивает навыки без id автора', async () => {
    await expect(getSkillsByAuthorApi('')).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('обновляет навык по PATCH /skills/:id без категории', async () => {
    document.cookie = 'accessToken=edit-skill-token; path=/';
    const skill = {
      id: 42,
      name: 'Новое название',
      description: 'Новое описание навыка',
      skillImages: ['/uploads/new.png'],
      authorId: 7,
      likedByUserIds: [],
    };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [skill], total: 1, offset: 0, limit: 1 }), {
        status: 200,
      }),
    );
    const changes = {
      name: 'Новое название',
      description: 'Новое описание навыка',
      skillImages: ['/uploads/new.png'],
    };

    await expect(updateSkillApi(42, changes)).resolves.toEqual(skill);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/skills/42`);
    expect(options.method).toBe('PATCH');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer edit-skill-token',
      'Content-Type': 'application/json;charset=utf-8',
    });
    expect(JSON.parse(String(options.body))).toEqual(changes);
    expect(JSON.parse(String(options.body))).not.toHaveProperty('categoryId');
  });

  test('отклоняет ответ PATCH /skills/:id с пустым списком', async () => {
    document.cookie = 'accessToken=edit-skill-token; path=/';
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ skills: [], total: 0, offset: 0, limit: 1 }), {
        status: 200,
      }),
    );

    await expect(updateSkillApi(42, { name: 'Новое название' })).rejects.toThrow(
      'Не удалось обновить навык',
    );
  });

  test('удаляет навык по DELETE /skills/:id и возвращает id', async () => {
    document.cookie = 'accessToken=delete-skill-token; path=/';
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: 42 }), { status: 200 }));

    await expect(deleteSkillApi(42)).resolves.toEqual({ id: 42 });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/skills/42`);
    expect(options.method).toBe('DELETE');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer delete-skill-token',
    });
  });

  test('отклоняет ответ DELETE /skills/:id без id', async () => {
    document.cookie = 'accessToken=delete-skill-token; path=/';
    fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));

    await expect(deleteSkillApi(42)).rejects.toThrow('Не удалось удалить навык');
  });

  test('получает похожих пользователей по GET /skills/:id/similar', async () => {
    document.cookie = 'accessToken=similar-token; path=/';
    const users = [{ id: 8, name: 'Мария', about: null, avatar: '/uploads/maria.jpg', city: null }];
    fetchMock.mockResolvedValue(new Response(JSON.stringify(users), { status: 200 }));

    await expect(getSimilarUsersApi(42)).resolves.toEqual(users);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/skills/42/similar`);
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer similar-token',
    });
  });

  test('получает публичный профиль автора по GET /users/:id', async () => {
    const author = {
      id: 7,
      name: 'Иван',
      about: 'Люблю ритм и кофе',
      city: { id: 1, name: 'Санкт-Петербург' },
      gender: 'MALE',
      avatar: '/uploads/avatar.jpg',
      age: 34,
    };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(author), { status: 200 }));

    await expect(getUserByIdApi(7)).resolves.toEqual(author);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/users/7`);
    expect(options.headers).not.toHaveProperty('Authorization');
  });

  test('получает текущего пользователя по GET /users/me с Bearer-токеном', async () => {
    document.cookie = 'accessToken=me-token; path=/';
    const currentUser = {
      id: 1,
      name: 'Анна',
      about: 'Люблю учиться',
      city: { id: 2, name: 'Москва' },
      gender: 'FEMALE',
      avatar: '/uploads/avatar.jpg',
      age: 25,
    };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(currentUser), { status: 200 }));

    await expect(getCurrentUserApi()).resolves.toEqual(currentUser);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/users/me`);
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer me-token',
    });
  });

  test('ищет города по GET /cities?search=', async () => {
    const cities = [
      { id: 1, name: 'Казань' },
      { id: 2, name: 'Казань-2' },
    ];
    fetchMock.mockResolvedValue(new Response(JSON.stringify(cities), { status: 200 }));

    await expect(getCitiesApi(' Каз ')).resolves.toEqual(cities);

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(`${API_BASE_URL}/cities?search=${encodeURIComponent('Каз')}`);
  });

  test('при 401 обновляет пару токенов через POST /auth/refresh и повторяет запрос', async () => {
    const users = [{ _id: '1', name: 'Анна', email: 'anna@example.com' }];
    localStorage.setItem('refreshToken', 'old-refresh');
    document.cookie = 'accessToken=old-access; path=/';
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ statusCode: 401, message: 'Unauthorized' }), {
          status: 401,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'new-access', refreshToken: 'new-refresh' }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(users), { status: 200 }));

    await expect(getUsersApi()).resolves.toEqual(users);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/users');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      headers: { Authorization: 'Bearer old-access' },
    });
    expect(fetchMock.mock.calls[1]).toEqual([
      '/api/auth/refresh',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json;charset=utf-8',
        },
        body: JSON.stringify({ refreshToken: 'old-refresh' }),
      },
    ]);
    expect(fetchMock.mock.calls[2][1]).toMatchObject({
      headers: { Authorization: 'Bearer new-access' },
    });
    expect(localStorage.getItem('refreshToken')).toBe('new-refresh');
    expect(document.cookie).toContain('accessToken=new-access');
  });

  test('не повторяет запрос без refreshToken и предлагает войти заново', async () => {
    const error = { statusCode: 401, message: 'Unauthorized' };
    const onSessionExpired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    document.cookie = 'accessToken=old-access; path=/';
    localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, user: null }));
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(error), { status: 401 }));

    await expect(getUsersApi()).rejects.toEqual(error);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(localStorage.getItem('auth')).toBeNull();
    expect(document.cookie).not.toContain('accessToken=old-access');
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  });

  test('очищает сессию, если обновить токены не удалось', async () => {
    const error = { statusCode: 401, message: 'jwt expired' };
    localStorage.setItem('refreshToken', 'expired-refresh');
    document.cookie = 'accessToken=old-access; path=/';
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify(error), { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ statusCode: 401, message: 'Доступ запрещен' }), {
          status: 401,
        }),
      );

    await expect(getUsersApi()).rejects.toEqual(error);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(document.cookie).not.toContain('accessToken=old-access');
  });

  test('повторяет запрос только один раз', async () => {
    const error = { statusCode: 401, message: 'Unauthorized' };
    localStorage.setItem('refreshToken', 'old-refresh');
    document.cookie = 'accessToken=old-access; path=/';
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify(error), { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'new-access', refreshToken: 'new-refresh' }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(error), { status: 401 }));

    await expect(getUsersApi()).rejects.toEqual(error);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  test('использует один запрос обновления для параллельных 401', async () => {
    const users = [{ _id: '1', name: 'Анна', email: 'anna@example.com' }];
    localStorage.setItem('refreshToken', 'old-refresh');
    document.cookie = 'accessToken=old-access; path=/';

    let resolveRefresh: (response: Response) => void = () => undefined;
    const refreshResponse = new Promise<Response>(resolve => {
      resolveRefresh = resolve;
    });
    let usersRequests = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/auth/refresh') return refreshResponse;
      usersRequests += 1;
      if (usersRequests <= 2) {
        return Promise.resolve(
          new Response(JSON.stringify({ statusCode: 401, message: 'Unauthorized' }), {
            status: 401,
          }),
        );
      }
      return Promise.resolve(new Response(JSON.stringify(users), { status: 200 }));
    });

    const firstRequest = getUsersApi();
    const secondRequest = getUsersApi();
    await new Promise(resolve => setTimeout(resolve, 0));
    resolveRefresh(
      new Response(JSON.stringify({ accessToken: 'new-access', refreshToken: 'new-refresh' }), {
        status: 200,
      }),
    );

    await expect(Promise.all([firstRequest, secondRequest])).resolves.toEqual([users, users]);
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1);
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

  test('отправляет данные профиля на POST /auth/register без данных навыка', async () => {
    const response = {
      user: {
        id: 1,
        name: 'Анна',
        email: 'anna@example.com',
        about: null,
        birthdate: '1990-05-15',
        city: { id: 42, name: 'Казань' },
        gender: 'FEMALE',
        avatar: '/uploads/avatar.png',
      },
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    };
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(response),
    });

    const payload = {
      name: 'Анна',
      email: 'anna@example.com',
      password: 'password123',
      avatar: '/uploads/avatar.png',
      birthdate: '1990-05-15',
      cityId: 42,
      gender: 'FEMALE' as const,
    };

    const data = await registerUserApi(payload);

    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });
    expect(data).toEqual(response);
  });

  test('отправляет POST /auth/logout с Bearer-токеном', async () => {
    document.cookie = 'accessToken=logout-token; path=/';
    fetchMock.mockResolvedValue(new Response(null, { status: 201 }));

    await expect(logoutUserApi()).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer logout-token',
      },
    });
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

  test('загружает изображение на POST /files/upload через FormData с полем file', async () => {
    document.cookie = 'accessToken=upload-token; path=/';
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ url: '/uploads/image.png' }), { status: 201 }),
    );
    const file = new File(['image'], 'skill.png', { type: 'image/png' });

    await expect(uploadImageApi(file)).resolves.toEqual({ url: '/uploads/image.png' });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/files/upload`);
    expect(options.method).toBe('POST');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer upload-token',
    });
    expect(options.headers).not.toHaveProperty('Content-Type');
    expect(options.body).toBeInstanceOf(FormData);

    const uploadedFile = (options.body as FormData).get('file') as File;
    expect(uploadedFile).toBeInstanceOf(File);
    expect(uploadedFile.name).toBe('skill.png');
    expect(uploadedFile.type).toBe('image/png');
  });

  test('загружает несколько изображений по одному и сохраняет порядок url', async () => {
    const files = [
      new File(['first'], 'first.png', { type: 'image/png' }),
      new File(['second'], 'second.jpg', { type: 'image/jpeg' }),
      new File(['third'], 'third.png', { type: 'image/png' }),
    ];
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: '/uploads/first.png' }), { status: 201 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: '/uploads/second.jpg' }), { status: 201 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: '/uploads/third.png' }), { status: 201 }),
      );

    await expect(uploadImagesApi(files)).resolves.toEqual([
      '/uploads/first.png',
      '/uploads/second.jpg',
      '/uploads/third.png',
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const uploadedNames = fetchMock.mock.calls.map(
      ([, options]) => ((options as RequestInit).body as FormData).get('file') as File,
    );
    expect(uploadedNames.map(file => file.name)).toEqual(['first.png', 'second.jpg', 'third.png']);
  });

  test('отклоняет загрузку, если сервер не вернул url изображения', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 201 }));

    await expect(
      uploadImagesApi([new File(['image'], 'skill.png', { type: 'image/png' })]),
    ).rejects.toThrow('Сервер не вернул ссылку на загруженное изображение');
  });
  
  test('получает входящие заявки через GET /requests/incoming с Bearer-токеном', async () => {
    document.cookie = 'accessToken=request-token; path=/';
    const incoming = [
      {
        id: 15,
        status: 'pending',
        sender: { id: 7, name: 'Иван' },
        offeredSkill: { title: 'Гитара' },
        requestedSkill: { title: 'Программирование' },
      },
    ];
    fetchMock.mockResolvedValue(new Response(JSON.stringify(incoming), { status: 200 }));

    await expect(getIncomingRequestsApi()).resolves.toEqual(incoming);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/requests/incoming`);
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer request-token',
    });
  });

  test('получает исходящие заявки через GET /requests/outgoing с Bearer-токеном', async () => {
    document.cookie = 'accessToken=request-token; path=/';
    const outgoing = [
      {
        id: 16,
        status: 'pending',
        receiver: { id: 8, name: 'Мария' },
        offeredSkill: { title: 'Гитара' },
        requestedSkill: { title: 'Программирование' },
      },
    ];
    fetchMock.mockResolvedValue(new Response(JSON.stringify(outgoing), { status: 200 }));

    await expect(getOutgoingRequestsApi()).resolves.toEqual(outgoing);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/requests/outgoing`);
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer request-token',
    });
  });

  test('отменяет заявку через DELETE /requests/:id с Bearer-токеном', async () => {
    document.cookie = 'accessToken=request-token; path=/';
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: 16 }), { status: 200 }));

    await expect(deleteRequestApi(16)).resolves.toEqual({ id: 16 });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/requests/16`);
    expect(options.method).toBe('DELETE');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer request-token',
    });
  });
  test('отправляет заявку на обмен через POST /requests с id обоих навыков', async () => {
    document.cookie = 'accessToken=request-token; path=/';
    const createdRequest = { id: 15, status: 'pending', isRead: false };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(createdRequest), { status: 201 }));
    const data = { offeredSkillId: 21, requestedSkillId: 42 };

    await expect(createRequestApi(data)).resolves.toEqual(createdRequest);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/requests`);
    expect(options.method).toBe('POST');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer request-token',
      'Content-Type': 'application/json;charset=utf-8',
    });
    expect(JSON.parse(String(options.body))).toEqual(data);
  });

  test('отклоняет отправку заявки, если бэкенд не вернул id', async () => {
    document.cookie = 'accessToken=request-token; path=/';
    fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 201 }));

    await expect(createRequestApi({ offeredSkillId: 21, requestedSkillId: 42 })).rejects.toThrow(
      'Не удалось отправить заявку на обмен',
    );
  });
});
