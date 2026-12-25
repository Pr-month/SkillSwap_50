import { User } from '@/entities/user/model/types';

export const checkResponse = <T>(res: Response): Promise<T> =>
  res.ok ? res.json() : res.json().then(err => Promise.reject(err));

export type TServerResponse<T> = {
  success: boolean;
} & T;

export type TRefreshResponse = TServerResponse<{
  refreshToken: string;
  accessToken: string;
}>;

export type TAuthResponse = TServerResponse<{
  refreshToken: string;
  accessToken: string;
  user: User;
}>;

export type TLoginResponse = {
  accessToken: string;
  user: User;
};

export type TUserResponse = TServerResponse<{ user: User }>;

export type TLoginData = {
  email: string;
  password: string;
};
