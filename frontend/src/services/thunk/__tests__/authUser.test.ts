import { vi } from 'vitest';
import { fetchUser, loginUser, logoutUserApi } from '../authUser';
import { AUTH_USER_SLICE } from '../../slices/slicesName';

vi.mock('@/api/skillSwapApi', () => ({
  loginUserApi: vi.fn(),
  getCurrentUserApi: vi.fn(),
  logoutUserApi: vi.fn(),
}));

vi.mock('@/shared/utils/cookies', () => ({
  setCookie: vi.fn(),
  deleteCookie: vi.fn(),
  getCookie: vi.fn(),
}));

describe('authUser thunks', () => {
  afterEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  describe('fetchUser', () => {
    test('запрашивает текущего пользователя, если есть токен, и сохраняет данные для шапки', async () => {
      const { getCurrentUserApi } = await import('@/api/skillSwapApi');
      const { getCookie } = await import('@/shared/utils/cookies');
      const currentUser = {
        id: 1,
        name: 'Анна',
        about: 'Люблю учиться',
        city: { id: 2, name: 'Москва' },
        gender: 'FEMALE',
        avatar: '/uploads/avatar.jpg',
        age: 25,
      };
      (getCookie as jest.Mock).mockReturnValue('access-token');
      (getCurrentUserApi as jest.Mock).mockResolvedValue(currentUser);

      const dispatch = vi.fn();
      const thunk = fetchUser();
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/fetchUser/fulfilled`);
      expect(getCookie).toHaveBeenCalledWith('accessToken');
      expect(result.payload).toEqual({
        user: {
          _id: '1',
          name: 'Анна',
          image: '/uploads/avatar.jpg',
          city: 'Москва',
          gender: 'female',
          birthdayDate: '',
          description: 'Люблю учиться',
          likes: [],
          wantsToLearn: [],
          createdAt: '',
        },
      });
    });

    test('не отправляет запрос без токена', async () => {
      const { getCurrentUserApi } = await import('@/api/skillSwapApi');
      const { getCookie } = await import('@/shared/utils/cookies');
      (getCookie as jest.Mock).mockReturnValue(undefined);

      const dispatch = vi.fn();
      const thunk = fetchUser();
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/fetchUser/rejected`);
      expect(result.payload).toBe('Токен отсутствует');
      expect(getCurrentUserApi).not.toHaveBeenCalled();
    });

    test('ошибка запроса', async () => {
      const { getCurrentUserApi } = await import('@/api/skillSwapApi');
      const { getCookie } = await import('@/shared/utils/cookies');
      (getCookie as jest.Mock).mockReturnValue('access-token');
      (getCurrentUserApi as jest.Mock).mockRejectedValue('error');

      const dispatch = vi.fn();
      const thunk = fetchUser();
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/fetchUser/rejected`);
      expect(result.payload).toBe('error');
    });
  });

  describe('loginUser', () => {
    test('успешный логин', async () => {
      const { loginUserApi } = await import('@/api/skillSwapApi');
      const { setCookie } = await import('@/shared/utils/cookies');
      localStorage.setItem('refreshToken', 'stale-refresh');
      const authData = {
        accessToken: 'token',
        user: { _id: '1', name: 'Test', email: 'test@example.com' },
      };
      (loginUserApi as jest.Mock).mockResolvedValue(authData);

      const dispatch = vi.fn();
      const thunk = loginUser({ email: 'test', password: '123' });
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/loginUser/fulfilled`);
      expect(result.payload).toEqual(authData);
      expect(setCookie as jest.Mock).toHaveBeenCalledWith('accessToken', 'token');
      expect(localStorage.getItem('refreshToken')).toBeNull();
    });

    test('ошибка логина', async () => {
      const { loginUserApi } = await import('@/api/skillSwapApi');
      (loginUserApi as jest.Mock).mockRejectedValue('error');

      const dispatch = vi.fn();
      const thunk = loginUser({ email: 'test', password: '123' });
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/loginUser/rejected`);
      expect(result.payload).toBe('error');
    });
  });

  describe('logoutUserApi', () => {
    test('отправляет запрос выхода и очищает токены и данные пользователя', async () => {
      const { logoutUserApi: logoutRequest } = await import('@/api/skillSwapApi');
      const { deleteCookie } = await import('@/shared/utils/cookies');
      localStorage.setItem('refreshToken', 'refresh-token');
      localStorage.setItem('accessToken', 'access-token');
      localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true }));
      localStorage.setItem('currentUser', JSON.stringify({ id: 1 }));
      localStorage.setItem('registrationData', JSON.stringify({ email: 'test@example.com' }));
      (logoutRequest as jest.Mock).mockResolvedValue(undefined);

      const dispatch = vi.fn();
      const thunk = logoutUserApi();
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/logoutUserApi/fulfilled`);
      expect(logoutRequest).toHaveBeenCalledTimes(1);
      expect(deleteCookie as jest.Mock).toHaveBeenCalledWith('accessToken');
      expect(localStorage.getItem('refreshToken')).toBeNull();
      expect(localStorage.getItem('accessToken')).toBeNull();
      expect(localStorage.getItem('auth')).toBeNull();
      expect(localStorage.getItem('currentUser')).toBeNull();
      expect(localStorage.getItem('registrationData')).toBeNull();
    });

    test('ошибка логаута: локальная сессия всё равно очищается', async () => {
      const { logoutUserApi: logoutRequest } = await import('@/api/skillSwapApi');
      const { deleteCookie } = await import('@/shared/utils/cookies');
      localStorage.setItem('refreshToken', 'refresh-token');
      localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true }));
      (logoutRequest as jest.Mock).mockRejectedValue('error');

      const dispatch = vi.fn();
      const thunk = logoutUserApi();
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/logoutUserApi/rejected`);
      expect(result.payload).toBe('error');
      expect(deleteCookie as jest.Mock).toHaveBeenCalledWith('accessToken');
      expect(localStorage.getItem('refreshToken')).toBeNull();
      expect(localStorage.getItem('auth')).toBeNull();
    });
  });
});
