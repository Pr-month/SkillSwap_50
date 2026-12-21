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

type AuthResponse = ServerResponse<{ accessToken: string; refreshToken: string }>;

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

const readSkillFromResponse = (body: SkillByIdResponse, fallback: string): SkillById => {
  const skill = body.skills?.[0];
  if (!skill) {
    throw new Error(fallback);
  }
  return skill;
};

export const getSkillByIdApi = async (id: string): Promise<SkillById> => {
  const res = await fetch(`/api/skills/${id}`);
  if (!res.ok) {
    throw new Error('Не удалось загрузить навык');
  }

  return readSkillFromResponse((await res.json()) as SkillByIdResponse, 'Навык не найден');
};

export const addSkillToFavoriteApi = async (id: string, token: string): Promise<SkillById> => {
  const res = await fetch(`/api/skills/${id}/favorite`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error(await readApiError(res, 'Не удалось добавить навык в избранное'));
  }

  return readSkillFromResponse(
    (await res.json()) as SkillByIdResponse,
    'Не удалось добавить навык в избранное',
  );
};

export type CategoryOption = {
  id: number;
  name: string;
  children: { id: number; name: string }[];
};

export const getCategoriesApi = async (): Promise<CategoryOption[]> => {
  const res = await fetch(`/api/categories`);
  if (!res.ok) {
    throw new Error('Не удалось загрузить категории');
  }

  const body = await res.json();
  return Array.isArray(body) ? body : [];
};

export type RegisterAccountData = {
  name: string;
  email: string;
  password: string;
  birthdate?: string;
  gender?: 'MALE' | 'FEMALE';
  avatar?: string;
};

export type RegisterAccountResponse = {
  accessToken: string;
  refreshToken: string;
};

const readApiError = async (res: Response, fallback: string) => {
  try {
    const body = await res.json();
    if (typeof body?.message === 'string') return body.message;
    if (Array.isArray(body?.message)) return body.message.join(', ');
  } catch {
    return fallback;
  }
  return fallback;
};

export const registerAccountApi = async (
  data: RegisterAccountData,
): Promise<RegisterAccountResponse> => {
  const res = await fetch(`/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    throw new Error(await readApiError(res, 'Не удалось зарегистрироваться'));
  }

  return res.json();
};

export type CreateSkillData = {
  name: string;
  description: string;
  categoryId: number;
  skillImages: string[];
};

export const createSkillApi = async (token: string, data: CreateSkillData) => {
  const res = await fetch(`/api/skills`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    throw new Error(await readApiError(res, 'Не удалось создать навык'));
  }

  return res.json();
};

type CatalogUserResponse = {
  id: number;
  name: string;
  about: string | null;
  city: { id: number; name: string } | null;
  gender: string | null;
  avatar: string | null;
  age: number | null;
};

export const getUsersApi = async (): Promise<User[]> => {
  const res = await fetch(`/api/users`);
  if (!res.ok) {
    throw new Error('Не удалось получить данные о пользователях');
  }

  const body = await res.json();
  const users = Array.isArray(body) ? (body as CatalogUserResponse[]) : [];

  return users.map(user => ({
    _id: String(user.id),
    name: user.name,
    image: user.avatar ?? '',
    city: user.city?.name ?? '',
    age: user.age,
    gender: user.gender === 'MALE' ? 'male' : user.gender === 'FEMALE' ? 'female' : 'any',
    birthdayDate: '',
    description: user.about ?? '',
    likes: [],
    createdAt: '',
    canTeach: {
      category: 'Бизнес и карьера',
      subcategory: 'Маркетинг и реклама',
      subcategoryId: '',
      name: '',
      image: [],
      description: '',
      customSkillId: '',
    },
    wantsToLearn: [],
  }));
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
