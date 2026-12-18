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

export type CatalogSkillResponse = {
  id: number;
  name: string;
  description: string | null;
  skillImages: string[] | null;
  authorId: number;
  likedByUserIds: string[] | null;
};

type CatalogSkillsResponse = {
  skills: CatalogSkillResponse[];
  total: number;
};

export type CatalogUserResponse = {
  id: number;
  name: string;
  about: string | null;
  city: { id: number; name: string } | null;
  gender: 'MALE' | 'FEMALE' | null;
  avatar: string | null;
  age: number | null;
};
type AuthResponse = ServerResponse<{ accessToken: string; refreshToken: string }>;

export const getSkillsApi = async () => {
  const res = await fetch(`/api/skills`);
  const checkedRes = await checkResponse<SkillResponse>(res);
  return assertSuccess(checkedRes, 'Не удалось получить навыки');
};

// getSkillsApi используется справочником категорий; каталог имеет другой контракт.
export const getCatalogSkillsApi = async (): Promise<CatalogSkillResponse[]> => {
  const skills: CatalogSkillResponse[] = [];
  const limit = 100;

  while (true) {
    const res = await fetch(`/api/skills?offset=${skills.length}&limit=${limit}&sortBy=id&order=DESC`);
    const page = await checkResponse<CatalogSkillsResponse>(res);
    if (!Array.isArray(page.skills) || !Number.isInteger(page.total) || page.total < 0) {
      throw new Error('Некорректный ответ GET /skills');
    }
    skills.push(...page.skills);
    if (skills.length >= page.total) return skills;
    if (page.skills.length === 0) throw new Error('Неполный ответ GET /skills');
  }
};

export const getUsersApi = async (): Promise<CatalogUserResponse[]> => {
  const res = await fetch('/api/users');
  return checkResponse<CatalogUserResponse[]>(res);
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
