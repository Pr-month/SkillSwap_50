import { vi } from 'vitest';
import { fetchUser, loginUser, logoutUserApi } from '../authUser';
import { AUTH_USER_SLICE } from '../../slices/slicesName';

vi.mock('@/shared/mocks/authMock', () => ({
  logoutApi: vi.fn(),
}));

vi.mock('@/api/skillSwapApi', () => ({
  loginUserApi: vi.fn(),
  getCurrentUserApi: vi.fn(),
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
    test('успешный логаут', async () => {
      const { logoutApi } = await import('@/shared/mocks/authMock');
      const { deleteCookie } = await import('@/shared/utils/cookies');
      (logoutApi as jest.Mock).mockResolvedValue({ success: true });

      const dispatch = vi.fn();
      const thunk = logoutUserApi();
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/logoutUserApi/fulfilled`);
      expect(result.payload).toEqual({ success: true });
      expect(deleteCookie as jest.Mock).toHaveBeenCalledWith('accessToken');
      // Проверяем, что localStorage.removeItem был вызван
      // Можно добавить spy, если нужно строгое покрытие
    });

    test('ошибка логаута', async () => {
      const { logoutApi } = await import('@/shared/mocks/authMock');
      (logoutApi as jest.Mock).mockRejectedValue('error');

      const dispatch = vi.fn();
      const thunk = logoutUserApi();
      const result = await thunk(dispatch, () => ({}), undefined);

      expect(result.type).toBe(`${AUTH_USER_SLICE}/logoutUserApi/rejected`);
      expect(result.payload).toBe('error');
    });
  });
});
