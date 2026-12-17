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

/** Фактический формат GET /skills в backend (отличается от справочника навыков). */
export type CatalogSkill = {
  id: number;
  name: string;
  description: string | null;
  skillImages: string[] | null;
  authorId: number;
  likedByUserIds: string[] | null;
};

export type PaginatedCatalogSkills = {
  skills: CatalogSkill[];
  total: number;
  offset: number;
  limit: number;
};

export const getCatalogSkillsApi = async (
  offset: number,
  limit: number,
  signal?: AbortSignal,
): Promise<PaginatedCatalogSkills> => {
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  const response = await fetch(`/api/skills?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new Error(`Не удалось загрузить навыки (HTTP ${response.status})`);
  }
  const data: PaginatedCatalogSkills = await response.json();
  if (!Array.isArray(data.skills) || !Number.isInteger(data.total) || data.total < 0) {
    throw new Error('Некорректный ответ сервера при загрузке навыков');
  }
  return data;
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
