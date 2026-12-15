import { createAsyncThunk } from '@reduxjs/toolkit';
import { AUTH_USER_SLICE } from '../slices/slicesName';
import { TLoginData, TLoginResponse } from '@/shared/utils/api';
import { logoutApi } from '@/shared/mocks/authMock';
import { getCurrentUserApi, loginUserApi } from '@/api/skillSwapApi';
import type { TCurrentUser } from '@/api/skillSwapApi';
import { User } from '@/entities/user/model/types';
import { deleteCookie, getCookie, setCookie } from '@/shared/utils/cookies';

const mapCurrentUserToUser = (currentUser: TCurrentUser): User => {
  const { id, name, about, city, gender, avatar } = currentUser;

  // GET /users/me пока не возвращает навыки пользователя, поэтому canTeach не заполняем.
  return {
    _id: String(id),
    name,
    image: avatar ?? '',
    city: city?.name ?? '',
    gender: gender === 'MALE' ? 'male' : gender === 'FEMALE' ? 'female' : 'any',
    birthdayDate: '',
    description: about ?? '',
    likes: [],
    wantsToLearn: [],
    createdAt: '',
  } as unknown as User;
};

export const fetchUser = createAsyncThunk<{ user: User }, void>(
  `${AUTH_USER_SLICE}/fetchUser`,
  async (_, { rejectWithValue }) => {
    // Для гостя не отправляем запрос: иначе 401 запустит сценарий истёкшей сессии.
    if (!getCookie('accessToken')) {
      return rejectWithValue('Токен отсутствует');
    }

    try {
      const currentUser = await getCurrentUserApi();
      return { user: mapCurrentUserToUser(currentUser) };
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const loginUser = createAsyncThunk<TLoginResponse, TLoginData>(
  `${AUTH_USER_SLICE}/loginUser`,
  async (dataUser, { rejectWithValue }) => {
    try {
      const data = await loginUserApi(dataUser);
      setCookie('accessToken', data.accessToken);
      localStorage.removeItem('refreshToken');
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const logoutUserApi = createAsyncThunk(
  `${AUTH_USER_SLICE}/logoutUserApi`,
  async (_, { rejectWithValue }) => {
    try {
      const data = await logoutApi();
      deleteCookie('accessToken');
      localStorage.removeItem('accessToken');
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);
