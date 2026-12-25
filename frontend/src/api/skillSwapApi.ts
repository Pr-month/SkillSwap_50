import type { Category } from '@/entities/category/model/types';
import { Skill } from '@/entities/skill/model/types';
import { TLoginResponse } from '@/shared/utils/api';
import { getCookie, setCookie } from '@/shared/utils/cookies';
import { notifySessionExpired } from '@/shared/utils/session';

const API_BASE_URL = (import.meta.env.VITE_SKILLSWAP_API_URL || '/api').replace(/\/+$/, '');
const REFRESH_TOKEN_KEY = 'refreshToken';
const ACCESS_TOKEN_COOKIE = 'accessToken';
// Vite-прокси убирает префикс /api, поэтому бэкенд получает POST /auth/refresh.
const REFRESH_URL = `${API_BASE_URL}/auth/refresh`;

/**
 * Читает тело ответа и возвращает его как есть, без обёрток success/data.
 * Пустое тело не парсим через json(), чтобы не получить ошибку.
 */
const readResponseBody = async <T>(res: Response): Promise<T | undefined> => {
  if (res.status === 204 || res.status === 205) {
    return undefined;
  }

  if (typeof res.text === 'function') {
    const text = await res.text();
    if (typeof text === 'string') {
      return text.trim() ? (JSON.parse(text) as T) : undefined;
    }
  }

  if (typeof res.json === 'function') {
    return (await res.json()) as T;
  }

  return undefined;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number) {
    super(`Request failed with status ${status}`);
    this.status = status;
  }
}

const checkResponse = async <T>(res: Response): Promise<T> => {
  const body = await readResponseBody<T>(res);

  if (!res.ok) {
    return Promise.reject(body ?? new Error(`Ошибка запроса: ${res.status}`));
  }

  return body as T;
};

/**
 * Заголовок Authorization с Bearer-токеном для запросов,
 * которым нужна авторизация. Для гостя возвращает пустой объект,
 * чтобы публичные запросы (например, каталог) открывались без токена.
 */
export const getAuthHeaders = (): Record<string, string> => {
  const accessToken = getCookie(ACCESS_TOKEN_COOKIE);

  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
};

type Tokens = { accessToken: string; refreshToken: string };

let refreshRequest: Promise<Tokens> | null = null;

const isTokens = (data: unknown): data is Tokens => {
  if (!data || typeof data !== 'object') return false;

  const { accessToken, refreshToken } = data as Partial<Tokens>;
  return Boolean(accessToken && refreshToken);
};

const saveTokens = (tokens: Tokens) => {
  setCookie(ACCESS_TOKEN_COOKIE, tokens.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
};

/**
 * Обновляет пару токенов через POST /auth/refresh.
 * Параллельные 401 используют один общий запрос, чтобы не отправлять
 * один и тот же refreshToken несколько раз.
 */
export const refreshAccessToken = (): Promise<Tokens> => {
  if (refreshRequest) return refreshRequest;

  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    return Promise.reject(new Error('Refresh token отсутствует'));
  }

  refreshRequest = fetch(REFRESH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify({ refreshToken }),
  })
    .then(res => checkResponse<Tokens>(res))
    .then(tokens => {
      if (!isTokens(tokens)) {
        throw new Error('Некорректный ответ при обновлении токенов');
      }

      saveTokens(tokens);
      return tokens;
    })
    .finally(() => {
      refreshRequest = null;
    });

  return refreshRequest;
};

const withAuthHeaders = (headers?: HeadersInit): Record<string, string> => {
  const result: Record<string, string> = {};

  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      result[key] = value;
    });
  } else if (Array.isArray(headers)) {
    headers.forEach(([key, value]) => {
      result[key] = value;
    });
  } else if (headers) {
    Object.assign(result, headers);
  }

  Object.keys(result).forEach(key => {
    if (key.toLowerCase() === 'authorization') {
      delete result[key];
    }
  });

  return { ...result, ...getAuthHeaders() };
};

/**
 * Выполняет запрос с accessToken. При 401 и наличии refreshToken
 * один раз обновляет пару токенов и повторяет запрос.
 * Если обновить токены не удалось, предлагает войти заново.
 */
const requestWithAuth = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
  const performRequest = () =>
    fetch(url, {
      ...options,
      headers: withAuthHeaders(options.headers),
    });

  const checkResult = (res: Response) => {
    if (res.status === 500 && url === `${API_BASE_URL}/skills`) throw new ApiError(res.status);
    return checkResponse<T>(res);
  };

  const response = await performRequest();
  if (response.status !== 401) {
    return checkResult(response);
  }

  if (!localStorage.getItem(REFRESH_TOKEN_KEY)) {
    notifySessionExpired();
    return checkResult(response);
  }

  try {
    await refreshAccessToken();
  } catch {
    notifySessionExpired();
    return checkResult(response);
  }

  const retryResponse = await performRequest();
  if (retryResponse.status === 401) {
    notifySessionExpired();
  }

  return checkResult(retryResponse);
};

export type TSkillsResponse = {
  skills: Skill[];
  total: number;
  offset: number;
  limit: number;
};

export type TCurrentUser = {
  id: number;
  name: string;
  about: string | null;
  city: { id: number; name: string } | null;
  gender: 'MALE' | 'FEMALE' | null;
  avatar: string | null;
  age: number | null;
};

export type TPublicUser = TCurrentUser;

export type TCity = {
  id: number;
  name: string;
};

/**
 * Пользователь из GET /skills/:id/similar. Бэкенд отдаёт только
 * публичные поля профиля, поэтому возраст и пол могут отсутствовать.
 */
export type TSimilarUser = {
  id: number;
  name: string;
  about: string | null;
  city: TCity | null;
  avatar: string | null;
  gender?: 'MALE' | 'FEMALE' | null;
  age?: number | null;
};

export const getSkillsApi = async (): Promise<TSkillsResponse | Skill[]> => {
  return requestWithAuth<TSkillsResponse | Skill[]>(`${API_BASE_URL}/skills`);
};

export type TSkillDetails = {
  id: number;
  name: string;
  description: string | null;
  skillImages: string[] | null;
  authorId: number;
  likedByUserIds: string[] | null;
};

type TSkillDetailsResponse = {
  skills: TSkillDetails[];
  total: number;
  offset: number;
  limit: number;
};

const SKILLS_PAGE_SIZE = 100;

/**
 * Возвращает навыки пользователя. Отдельного фильтра по автору у GET /skills
 * нет, поэтому читаем страницы и отбираем нужные на клиенте.
 */
export const getSkillsByAuthorApi = async (authorId: string | number): Promise<TSkillDetails[]> => {
  const targetAuthorId = String(authorId);
  if (!targetAuthorId) return [];

  const ownSkills: TSkillDetails[] = [];
  let offset = 0;

  while (true) {
    const body = await requestWithAuth<TSkillDetailsResponse>(
      `${API_BASE_URL}/skills?offset=${offset}&limit=${SKILLS_PAGE_SIZE}`,
    );
    const pageSkills = Array.isArray(body?.skills) ? body.skills : [];

    ownSkills.push(...pageSkills.filter(skill => String(skill.authorId) === targetAuthorId));

    offset += pageSkills.length;
    if (pageSkills.length === 0 || offset >= (body?.total ?? 0)) break;
  }

  return ownSkills;
};

/**
 * Получает навык по id. Бэкенд отдаёт его в том же конверте,
 * что и список, поэтому берём единственный элемент из skills.
 */
export const getSkillByIdApi = async (id: string | number): Promise<TSkillDetails> => {
  const body = await requestWithAuth<TSkillDetailsResponse>(
    `${API_BASE_URL}/skills/${encodeURIComponent(String(id))}`,
  );
  const skill = body.skills?.[0];

  if (!skill) {
    throw new Error('Навык не найден');
  }

  return skill;
};

/**
 * Возвращает навыки пользователя. Отдельного фильтра по автору у GET /skills
 * нет, поэтому читаем страницы и отбираем нужные на клиенте.
 */
export const getSkillsByAuthorApi = async (authorId: string | number): Promise<TSkillDetails[]> => {
  const targetAuthorId = String(authorId);
  if (!targetAuthorId) return [];

  const ownSkills: TSkillDetails[] = [];
  let offset = 0;

  while (true) {
    const body = await requestWithAuth<TSkillDetailsResponse>(
      `${API_BASE_URL}/skills?offset=${offset}&limit=${SKILLS_PAGE_SIZE}`,
    );
    const pageSkills = Array.isArray(body?.skills) ? body.skills : [];

    ownSkills.push(...pageSkills.filter(skill => String(skill.authorId) === targetAuthorId));

    offset += pageSkills.length;
    if (pageSkills.length === 0 || offset >= (body?.total ?? 0)) break;
  }

  return ownSkills;
};

/**
 * Тело PATCH /skills/:id. Категорию при редактировании бэкенд не принимает,
 * поэтому в запросе только название, описание и изображения.
 */
export type TUpdateSkillData = {
  name?: string;
  description?: string;
  skillImages?: string[];
};

export const updateSkillApi = async (
  id: string | number,
  data: TUpdateSkillData,
): Promise<TSkillDetails> => {
  const body = await requestWithAuth<TSkillDetailsResponse>(
    `${API_BASE_URL}/skills/${encodeURIComponent(String(id))}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify(data),
    },
  );
  const skill = body?.skills?.[0];

  if (!skill) {
    throw new Error('Не удалось обновить навык');
  }

  return skill;
};

/** Ответ DELETE /skills/:id: бэкенд возвращает id удалённого навыка. */
export type TDeleteSkillResponse = {
  id: number;
};

export const deleteSkillApi = async (id: string | number): Promise<TDeleteSkillResponse> => {
  const body = await requestWithAuth<TDeleteSkillResponse>(
    `${API_BASE_URL}/skills/${encodeURIComponent(String(id))}`,
    { method: 'DELETE' },
  );

  if (!body || typeof body.id !== 'number') {
    throw new Error('Не удалось удалить навык');
  }

  return body;
};

/**
 * Убирает навык из избранного текущего пользователя.
 * Бэкенд возвращает обновлённый навык в том же конверте, что и GET /skills/:id.
 */
export const removeSkillFromFavoriteApi = async (id: string | number): Promise<TSkillDetails> => {
  const body = await requestWithAuth<TSkillDetailsResponse>(
    `${API_BASE_URL}/skills/${encodeURIComponent(String(id))}/favorite`,
    { method: 'DELETE' },
  );
  const skill = body?.skills?.[0];

  if (!skill) {
    throw new Error('Не удалось убрать навык из избранного');
  }

  return skill;
};

export const getSimilarUsersApi = (id: string | number): Promise<TSimilarUser[]> => {
  return requestWithAuth<TSimilarUser[]>(
    `${API_BASE_URL}/skills/${encodeURIComponent(String(id))}/similar`,
  );
};

export const getCitiesApi = (search: string, signal?: AbortSignal): Promise<TCity[]> => {
  const query = search.trim();
  const url = query
    ? `${API_BASE_URL}/cities?search=${encodeURIComponent(query)}`
    : `${API_BASE_URL}/cities`;

  return requestWithAuth<TCity[]>(url, { signal });
};

export const getUsersApi = async () => {
  return requestWithAuth<CatalogUserResponse[]>(`${API_BASE_URL}/users`);
};

export const getCurrentUserApi = (): Promise<TCurrentUser> => {
  return requestWithAuth<TCurrentUser>(`${API_BASE_URL}/users/me`);
};

/**
 * Получает публичный профиль автора навыка.
 * Доступен без токена, но с токеном использует общий механизм обновления сессии.
 */
export const getUserByIdApi = (id: number | string): Promise<TPublicUser> => {
  return requestWithAuth<TPublicUser>(`${API_BASE_URL}/users/${encodeURIComponent(String(id))}`);
};

export type LoginData = {
  email: string;
  password: string;
};

export const loginUserApi = async (data: LoginData) => {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(data),
  });
  return checkResponse<TLoginResponse>(res);
};

export type TRegisterUserData = {
  name: string;
  email: string;
  password: string;
  avatar?: string;
  birthdate?: string;
  cityId?: number;
  gender?: 'MALE' | 'FEMALE';
};

export type TRegisteredUser = {
  id: number;
  name: string;
  email: string;
  about: string | null;
  birthdate: string | null;
  city: TCity | null;
  gender: 'MALE' | 'FEMALE' | null;
  avatar: string | null;
  role?: string;
};

export type TRegisterResponse = {
  user: TRegisteredUser;
  accessToken: string;
  refreshToken: string;
};

export const registerUserApi = async (data: TRegisterUserData): Promise<TRegisterResponse> => {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(data),
  });
  return checkResponse<TRegisterResponse>(res);
};

export const logoutUserApi = async (): Promise<void> => {
  const res = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  return checkResponse<void>(res);
};

/**
 * Тело PATCH /users/me: отправляем только изменённые поля профиля.
 * Город передаётся идентификатором, поэтому название города нужно
 * предварительно сопоставить с городом из GET /cities.
 */
export type TUpdateProfileData = {
  name?: string;
  about?: string;
  birthdate?: string;
  gender?: 'MALE' | 'FEMALE';
  cityId?: number;
};

export type TUpdatedUser = {
  id: number;
  name: string;
  email: string;
  about: string | null;
  birthdate: string | null;
  city: TCity | null;
  gender: 'MALE' | 'FEMALE' | null;
  avatar: string | null;
  role?: string;
};

export type TUpdateProfileResponse = TUpdatedUser;

/** Обновляет профиль текущего пользователя. Возвращает сохранённые данные. */
export const updateProfileApi = (data: TUpdateProfileData): Promise<TUpdateProfileResponse> => {
  return requestWithAuth<TUpdateProfileResponse>(`${API_BASE_URL}/users/me`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(data),
  });
};

export type TUploadImageResponse = {
  url: string;
};

export const uploadImageApi = (file: File): Promise<TUploadImageResponse> => {
  const formData = new FormData();
  formData.append('file', file);

  return requestWithAuth<TUploadImageResponse>(`${API_BASE_URL}/files/upload`, {
    method: 'POST',
    body: formData,
  });
};

/**
 * Загружает изображения по одному и возвращает их url в порядке выбора.
 */
export const uploadImagesApi = async (files: File[]): Promise<string[]> => {
  const urls: string[] = [];

  for (const file of files) {
    const { url } = await uploadImageApi(file);
    if (!url) {
      throw new Error('Сервер не вернул ссылку на загруженное изображение');
    }
    urls.push(url);
  }

  return urls;
};

export type UpdatePasswordData = {
  currentPassword: string;
  newPassword: string;
};

export const updatePasswordApi = (data: UpdatePasswordData): Promise<void> =>
  requestWithAuth<void>(`${API_BASE_URL}/users/me/password`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

export const updateAvatarApi = (avatar: string): Promise<void> =>
  requestWithAuth<void>(`${API_BASE_URL}/users/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ avatar }),
  });

export type IncomingRequest = {
  id: number;
  status: string;
  sender?: { id: number; name: string };
  offeredSkill?: { title: string };
  requestedSkill?: { title: string };
};

export type OutgoingRequest = {
  id: number;
  status: string;
  receiver?: { id: number; name: string };
  offeredSkill?: { title: string };
  requestedSkill?: { title: string };
};

/**
 * Входящие заявки текущего пользователя.
 * Для каждой заявки бэкенд возвращает отправителя и оба навыка обмена.
 */
export const getIncomingRequestsApi = (): Promise<IncomingRequest[]> =>
  requestWithAuth<IncomingRequest[]>(`${API_BASE_URL}/requests/incoming`);

/**
 * Исходящие заявки текущего пользователя.
 * Для каждой заявки бэкенд возвращает получателя и оба навыка обмена.
 */
export const getOutgoingRequestsApi = (): Promise<OutgoingRequest[]> =>
  requestWithAuth<OutgoingRequest[]>(`${API_BASE_URL}/requests/outgoing`);

export type TCreateRequestData = {
  offeredSkillId: number;
  requestedSkillId: number;
};

export type TCreateRequestResponse = {
  id: number;
  createdAt?: string;
  status?: string;
  isRead?: boolean;
};

/**
 * Отправляет заявку на обмен. offeredSkillId — свой навык, который предлагаем,
 * requestedSkillId — навык другого пользователя, на который открыта страница.
 */
export const createRequestApi = async (
  data: TCreateRequestData,
): Promise<TCreateRequestResponse> => {
  const body = await requestWithAuth<TCreateRequestResponse>(`${API_BASE_URL}/requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(data),
  });

  if (!body || typeof body.id !== 'number') {
    throw new Error('Не удалось отправить заявку на обмен');
  }

  return body;
};

const changeRequestStatus = (id: number, status: 'accepted' | 'rejected') =>
  requestWithAuth<void>(`${API_BASE_URL}/requests/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });

export const acceptRequestApi = (id: number) => changeRequestStatus(id, 'accepted');
export const rejectRequestApi = (id: number) => changeRequestStatus(id, 'rejected');

/**
 * Отменяет (удаляет) заявку на обмен по её id.
 * Удалять заявку может только её отправитель.
 */
export const deleteRequestApi = (id: number): Promise<{ id: number }> =>
  requestWithAuth<{ id: number }>(`${API_BASE_URL}/requests/${id}`, {
    method: 'DELETE',
  });

export const getCategoriesApi = () => requestWithAuth<Category[]>(`${API_BASE_URL}/categories`);

export type CityOption = TCity;
export type CatalogUserResponse = {
  id: number;
  name: string;
  about: string | null;
  city: { id: number; name: string } | null;
  gender: 'MALE' | 'FEMALE' | null;
  avatar: string | null;
  age: number | null;
};
export type CatalogSkill = {
  id: number;
  name: string;
  description: string | null;
  skillImages: string[] | null;
  authorId: number;
  likedByUserIds: string[] | null;
};

type SkillsPageResponse = {
  skills: CatalogSkill[];
  total: number;
  offset: number;
  limit: number;
};

export const getSkillsPageApi = async (offset: number, limit: number, signal?: AbortSignal) => {
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  return requestWithAuth<SkillsPageResponse>(API_BASE_URL + '/skills?' + params, { signal });
};

export const getCatalogSkillsApi = async () => {
  const items: CatalogSkill[] = [];
  while (true) {
    const page = await getSkillsPageApi(items.length, 100);
    items.push(...page.skills);
    if (!page.skills.length || items.length >= page.total) return items;
  }
};

export const addSkillToFavoriteApi = async (id: string | number): Promise<TSkillDetails> => {
  const body = await requestWithAuth<TSkillDetailsResponse>(
    `${API_BASE_URL}/skills/${encodeURIComponent(String(id))}/favorite`,
    { method: 'POST' },
  );
  const skill = body?.skills?.[0];

  if (!skill) {
    throw new Error('Не удалось добавить навык в избранное');
  }

  return skill;
};

export const createSkillApi = (data: {
  name: string;
  description: string;
  categoryId: number;
  skillImages: string[];
}) =>
  requestWithAuth(API_BASE_URL + '/skills', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
