import { Skill } from '@/entities/skill/model/types';
import { User } from '@/entities/user/model/types';
import { TLoginResponse } from '@/shared/utils/api';
import { getCookie } from '@/shared/utils/cookies';

const API_BASE_URL = (import.meta.env.VITE_SKILLSWAP_API_URL || '/api').replace(/\/+$/, '');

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
  const accessToken = getCookie('accessToken');

  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
};

export type TSkillsResponse = {
  skills: Skill[];
  total: number;
  offset: number;
  limit: number;
};

export const getSkillsApi = async (): Promise<TSkillsResponse | Skill[]> => {
  const res = await fetch(`${API_BASE_URL}/skills`, {
    headers: getAuthHeaders(),
  });
  return checkResponse<TSkillsResponse | Skill[]>(res);
};

export const getUsersApi = async () => {
  const res = await fetch(`${API_BASE_URL}/users/all`, {
    headers: getAuthHeaders(),
  });
  return checkResponse<User[]>(res);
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

// Добавляем тип для обновления профиля
export type TUpdateProfileData = {
  name: string;
  birthdate: string;
  gender: 'Мужской' | 'Женский';
  city: string;
  description: string;
  avatar?: string;
};

export type TUpdateProfileResponse = {
  user: User;
};

// Добавляем метод для обновления профиля
export const updateProfileApi = (data: TUpdateProfileData): Promise<TUpdateProfileResponse> => {
  return fetch(`${API_BASE_URL}/profile`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(data),
  }).then(res => checkResponse<TUpdateProfileResponse>(res));
};
