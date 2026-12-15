import { createAsyncThunk } from '@reduxjs/toolkit';
import { AUTH_USER_SLICE } from '../slices/slicesName';
import { TLoginData, TLoginResponse, TUserResponse } from '@/shared/utils/api';
import { getUserApi, logoutApi } from '@/shared/mocks/authMock';
import { loginUserApi } from '@/api/skillSwapApi';
import { deleteCookie, setCookie } from '@/shared/utils/cookies';

export const fetchUser = createAsyncThunk<TUserResponse, void>(
  `${AUTH_USER_SLICE}/fetchUser`,
  async (_, { rejectWithValue }) => {
    try {
      const data = await getUserApi();
      return data;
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
