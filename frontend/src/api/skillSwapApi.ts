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

export type ServerResponse<T> = {
  success: boolean;
  data: T;
};

export type IncomingRequest = {
  id: number;
  status: string;
  sender?: { id: number; name: string };
  offeredSkill?: { title: string };
  requestedSkill?: { title: string };
};

const bearerHeaders = (json = false): HeadersInit => {
  const token = getCookie('accessToken');
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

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

export const getIncomingRequestsApi = async (): Promise<IncomingRequest[]> => {
  const res = await fetch('/api/requests/incoming', { headers: bearerHeaders() });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Не удалось загрузить входящие заявки'));
  }
  return res.json() as Promise<IncomingRequest[]>;
};

export const acceptRequestApi = async (id: number): Promise<void> => {
  const res = await fetch(`/api/requests/${id}`, {
    method: 'PATCH',
    headers: bearerHeaders(true),
    body: JSON.stringify({ status: 'accepted' }),
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Не удалось принять заявку'));
  }
};

export const rejectRequestApi = async (id: number): Promise<void> => {
  const res = await fetch(`/api/requests/${id}`, {
    method: 'PATCH',
    headers: bearerHeaders(true),
    body: JSON.stringify({ status: 'rejected' }),
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Не удалось отклонить заявку'));
  }
};
