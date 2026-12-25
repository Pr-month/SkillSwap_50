import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider } from '@/features/auth/context/AuthProvider';
import { UserPanel } from './UserPanel';
import { GuestPanel } from '../GuestPanel/GuestPanel';
import { vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice, {
  initialState as authInitialState,
  userSliceSelectors,
} from '@/services/slices/authSlice';
import { useSelector } from '@/services/store/store';
import type { User } from '@/entities/user/model/types';

vi.mock('../NotificationMenu/NotificationMenu', () => ({
  NotificationMenu: ({ isOpen }: { isOpen: boolean }) => (
    <div data-testid="notification-menu" aria-hidden={!isOpen} />
  ),
}));

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    logoutUserApi: vi.fn(),
  };
});

vi.unmock('@/shared/hooks/useClickOutside');

const defaultUser = {
  _id: '1',
  name: 'Иван Иванов',
  image: '',
} as User;

const AuthArea = () => {
  const currentUser = useSelector(userSliceSelectors.selectUser);
  return currentUser ? <UserPanel /> : <GuestPanel />;
};

const renderWithAuth = (user: User = defaultUser) => {
  const authState = {
    isAuthenticated: true,
    user: { id: user._id, name: user.name, email: 'ivan@example.com' },
  };
  localStorage.setItem('auth', JSON.stringify(authState));
  const store = configureStore({
    reducer: { authUser: authSlice.reducer },
    preloadedState: {
      authUser: { ...authInitialState, data: user },
    },
  });
  return {
    store,
    ...render(
      <Provider store={store}>
        <BrowserRouter>
          <AuthProvider>
            <div data-testid="app-container">
              <AuthArea />
            </div>
          </AuthProvider>
        </BrowserRouter>
      </Provider>,
    ),
  };
};

describe('UserPanel', () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = 'accessToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.body.classList.remove('menu-open');
    vi.clearAllMocks();
  });

  afterEach(() => {
    document.body.classList.remove('menu-open');
    vi.unstubAllEnvs();
  });

  it('должен отображать имя пользователя и аватар', () => {
    renderWithAuth();
    expect(screen.getByText('Иван Иванов')).toBeInTheDocument();
    const avatar = screen.getByText('ИИ');
    expect(avatar).toBeInTheDocument();
    expect(avatar.className).toContain('avatar');
  });

  it('должен отображать аватар пользователя из сохранённых данных', () => {
    renderWithAuth({ ...defaultUser, image: '/uploads/avatar.jpg' });
    const avatar = screen.getByAltText('User avatar');
    expect(avatar).toHaveAttribute('src', '/uploads/avatar.jpg');
  });

  it('должен запрашивать аватар с бэкенда при абсолютном URL API', () => {
    vi.stubEnv('VITE_SKILLSWAP_API_URL', 'http://localhost:3000/api');
    renderWithAuth({ ...defaultUser, image: '/uploads/avatar.jpg' });

    const avatar = screen.getByAltText('User avatar');
    expect(avatar).toHaveAttribute('src', 'http://localhost:3000/uploads/avatar.jpg');
  });

  it('должен открывать и закрывать меню при клике на userInfo', async () => {
    const user = userEvent.setup();
    renderWithAuth();

    const userName = screen.getByText('Иван Иванов');
    await user.click(userName);
    expect(screen.getByText('Личный кабинет')).toBeInTheDocument();

    await user.click(userName);
    await waitFor(() => {
      expect(screen.queryByText('Личный кабинет')).not.toBeInTheDocument();
    });
  });

  it('должен открывать панель уведомлений при клике на иконку', async () => {
    const user = userEvent.setup();
    renderWithAuth();

    const notificationIcon = screen
      .getByTestId('app-container')
      .querySelector('[class*="notificationIcon"]')?.parentElement;
    await user.click(notificationIcon!);

    expect(screen.getByTestId('notification-menu')).toHaveAttribute('aria-hidden', 'false');
  });

  it('должен вызывать logout при клике на кнопку выхода', async () => {
    const user = userEvent.setup();
    const { logoutUserApi } = await import('@/api/skillSwapApi');
    (logoutUserApi as jest.Mock).mockResolvedValue(undefined);
    localStorage.setItem('refreshToken', 'refresh-token');
    localStorage.setItem('currentUser', JSON.stringify({ id: '1' }));
    document.cookie = 'accessToken=access-token; path=/';
    const { store } = renderWithAuth();

    await user.click(screen.getByText('Иван Иванов'));
    await user.click(screen.getByText('Выйти из аккаунта'));

    await waitFor(() => {
      expect(logoutUserApi).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('auth')).toBeNull();
    });
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(localStorage.getItem('currentUser')).toBeNull();
    expect(document.cookie).not.toContain('accessToken=access-token');
    expect(store.getState().authUser.data).toBeNull();
    expect(screen.getByText('Войти')).toBeInTheDocument();
    expect(screen.getByText('Зарегистрироваться')).toBeInTheDocument();
  });

  it('должен добавлять класс menu-open на body при открытии меню', async () => {
    const user = userEvent.setup();
    renderWithAuth();

    expect(document.body.classList.contains('menu-open')).toBe(false);
    await user.click(screen.getByText('Иван Иванов'));
    expect(document.body.classList.contains('menu-open')).toBe(true);

    await user.click(screen.getByText('Иван Иванов'));
    expect(document.body.classList.contains('menu-open')).toBe(false);
  });

  it('должен закрывать меню при клике вне панели', async () => {
    const user = userEvent.setup();
    renderWithAuth();

    await user.click(screen.getByText('Иван Иванов'));
    expect(screen.getByText('Личный кабинет')).toBeInTheDocument();

    await user.click(document.body);

    await waitFor(() => {
      expect(screen.queryByText('Личный кабинет')).not.toBeInTheDocument();
    });
  });
});
