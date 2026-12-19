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

export type CityOption = {
  id: number;
  name: string;
};

export const getCitiesApi = async (): Promise<CityOption[]> => {
  const res = await fetch(`/api/cities`);
  if (!res.ok) {
    throw new Error('Не удалось загрузить города');
  }

  const body = await res.json();
  return Array.isArray(body) ? body : [];
};

export const getSkillsApi = async () => {
  const res = await fetch(`/api/skills`);
  const checkedRes = await checkResponse<SkillResponse>(res);
  return assertSuccess(checkedRes, 'Не удалось получить навыки');
};

export type SkillById = {
  id: number;
  name: string;
  description: string | null;
  skillImages: string[] | null;
  authorId: number;
  likedByUserIds: string[] | null;
};

type SkillByIdResponse = {
  skills: SkillById[];
  total: number;
  offset: number;
  limit: number;
};

export const getSkillByIdApi = async (id: string): Promise<SkillById> => {
  const res = await fetch(`/api/skills/${id}`);
  if (!res.ok) {
    throw new Error('Не удалось загрузить навык');
  }

  const body = (await res.json()) as SkillByIdResponse;
  const skill = body.skills?.[0];
  if (!skill) {
    throw new Error('Навык не найден');
  }

  return skill;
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
