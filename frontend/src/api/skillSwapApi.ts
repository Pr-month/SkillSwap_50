import { Skill } from '@/entities/skill/model/types';
import { User } from '@/entities/user/model/types';
import { TServerResponse } from '@/shared/utils/api';
import { getCookie } from '@/shared/utils/cookies';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';  
const URL = API_BASE_URL ? `${API_BASE_URL}` : '';


const checkResponse = <T>(res: Response): Promise<T> =>
  res.ok ? res.json() : res.json().then(err => Promise.reject(err));

const assertSuccess = <T>(response: { success: boolean; data: T }, errorText: string) => {
  if (!response.success) throw new Error(errorText);
  return response.data;
};

type SkillResponse = ServerResponse<Skill[]>;

type UsersResponse = ServerResponse<User[]>;
type AuthResponse = ServerResponse<{ accessToken: string; refreshToken: string }>;

export const getSkillsApi = async () => {
  const res = await fetch(`/api/skills`);
  const checkedRes = await checkResponse<SkillResponse>(res);
  return assertSuccess(checkedRes, 'Не удалось получить навыки');
};

export const getUsersApi = async () => {
  const res = await fetch(`/api/users/all`);
  const checkedRes = await checkResponse<UsersResponse>(res);
  return assertSuccess(checkedRes, 'Не удалось получить данные о пользователях');
};

export type LoginData = {
  email: string;
  password: string;
};

export const loginUserApi = async (data: LoginData) => {
  const res = await fetch(`/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(data),
  });
  const checkedRes = await checkResponse<AuthResponse>(res);
  return assertSuccess(checkedRes, 'Не удалось залогиниться');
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

export type TUpdateProfileResponse = TServerResponse<{
  user: User;
}>;

// Добавляем метод для обновления профиля
export const updateProfileApi = (data: TUpdateProfileData): Promise<TUpdateProfileResponse> => {
  return fetch(`${URL}/api/profile`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
      authorization: getCookie('accessToken') || '',
    },
    body: JSON.stringify(data),
  }).then(res => checkResponse<TUpdateProfileResponse>(res));
};

const authHeaders = (token: string | undefined, json = false): HeadersInit => ({
  ...(json ? { 'Content-Type': 'application/json' } : {}),
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

const readErrorMessage = async (res: Response, fallback: string) => {
  try {
    const body: { message?: string | string[] } = await res.json();
    if (Array.isArray(body.message)) return body.message.join('. ');
    if (body.message) return body.message;
  } catch {
    return fallback;
  }
  return fallback;
};

export type UpdatePasswordData = {
  currentPassword: string;
  newPassword: string;
};

export const updatePasswordApi = async (data: UpdatePasswordData): Promise<void> => {
  const token = getCookie('accessToken');
  const res = await fetch('/api/users/me/password', {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    }),
  });

  if (res.ok) return;
  throw new Error(await readErrorMessage(res, 'Не удалось изменить пароль'));
};

export const uploadFileApi = async (file: File): Promise<{ url: string }> => {
  const token = getCookie('accessToken');
  const body = new FormData();
  body.append('file', file);

  const res = await fetch('/api/files/upload', {
    method: 'POST',
    headers: authHeaders(token),
    body,
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Не удалось загрузить изображение'));
  }

  return res.json() as Promise<{ url: string }>;
};

export const updateAvatarApi = async (avatar: string): Promise<void> => {
  const token = getCookie('accessToken');
  const res = await fetch('/api/users/me', {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ avatar }),
  });

  if (res.ok) return;
  throw new Error(await readErrorMessage(res, 'Не удалось обновить аватар'));
};

export type ServerResponse<T> = {
  success: boolean;
  data: T;
};
