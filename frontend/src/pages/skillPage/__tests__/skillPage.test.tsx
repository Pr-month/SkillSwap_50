import { render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkillPage from '../skillPage';
import { getSimilarUsersApi, getSkillByIdApi, getUserByIdApi } from '@/api/skillSwapApi';
import authSlice from '@/services/slices/authSlice';
import { exchangeReducer } from '@/services/slices/exchangeSlice';
import likeReducer from '@/services/slices/likeSlice';

vi.mock('@/widgets/skillCard/skillCard', () => ({
  default: () => <div data-testid="skill-card" />,
}));

vi.mock('@/widgets/sameOffers/sameOffers', () => ({
  default: ({ users }: { users: Array<{ name: string }> }) => (
    <div data-testid="same-offers">{users.map(user => user.name).join(', ')}</div>
  ),
}));

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    getSimilarUsersApi: vi.fn(),
    getSkillByIdApi: vi.fn(),
    getUserByIdApi: vi.fn(),
  };
});

const skill = {
  id: 42,
  name: 'Игра на барабанах',
  description: 'Научу играть с нуля',
  skillImages: ['/uploads/drums.jpg'],
  authorId: 7,
  likedByUserIds: [],
};

const author = {
  id: 7,
  name: 'Иван',
  about: 'Привет! Люблю ритм, кофе по утрам и людей, которые не боятся пробовать новое',
  city: { id: 1, name: 'Санкт-Петербург' },
  gender: 'MALE' as const,
  avatar: '/uploads/avatar.jpg',
  age: 34,
};

const similarUser = {
  id: 8,
  name: 'Мария',
  about: 'Учусь играть на барабанах',
  avatar: '/uploads/maria.jpg',
  city: { id: 2, name: 'Москва' },
  gender: 'FEMALE' as const,
  age: 25,
};

const renderSkillPage = () => {
  const store = configureStore({
    reducer: {
      authUser: authSlice.reducer,
      exchange: exchangeReducer,
      likes: likeReducer,
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/skill/42']}>
        <Routes>
          <Route path="/skill/:id" element={<SkillPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

describe('SkillPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.mocked(getSimilarUsersApi).mockResolvedValue([]);
    vi.mocked(getSkillByIdApi).mockResolvedValue(skill);
    vi.mocked(getUserByIdApi).mockResolvedValue(author);
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('показывает автора навыка из GET /users/:id', async () => {
    renderSkillPage();

    expect(await screen.findByText('Иван')).toBeInTheDocument();
    expect(getSkillByIdApi).toHaveBeenCalledWith('42');
    expect(getUserByIdApi).toHaveBeenCalledWith(7);
    expect(screen.getByAltText('Avatar Иван')).toHaveAttribute('src', '/uploads/avatar.jpg');
    expect(screen.getByText('Санкт-Петербург, 34 года')).toBeInTheDocument();
    expect(screen.getByText(author.about)).toBeInTheDocument();
  });

  it('не выводит пустые город и возраст', async () => {
    vi.mocked(getUserByIdApi).mockResolvedValue({
      ...author,
      city: null,
      age: null,
    });

    renderSkillPage();

    expect(await screen.findByText('Иван')).toBeInTheDocument();
    expect(screen.queryByText('Санкт-Петербург, 34 года')).not.toBeInTheDocument();
    expect(screen.queryByText(/null/)).not.toBeInTheDocument();
  });

  it('показывает ошибку, если профиль автора не загрузился', async () => {
    vi.mocked(getUserByIdApi).mockRejectedValue(new Error('Пользователь не найден'));

    renderSkillPage();

    expect(await screen.findByText('Пользователь не найден')).toBeInTheDocument();
  });

  it('открывает страницу 404, если GET /skills/:id вернул 404', async () => {
    vi.mocked(getSkillByIdApi).mockRejectedValue({
      statusCode: 404,
      message: 'Навык не найден',
    });

    renderSkillPage();

    expect(await screen.findByText('Страница не найдена')).toBeInTheDocument();
    expect(screen.getByAltText(/404/i)).toBeInTheDocument();
    expect(screen.queryByText('Навык не найден')).not.toBeInTheDocument();
    expect(getUserByIdApi).not.toHaveBeenCalled();
  });

  it('не показывает ошибку, пока навык загружается', () => {
    vi.mocked(getSkillByIdApi).mockImplementation(() => new Promise(() => {}));
    vi.mocked(getSimilarUsersApi).mockImplementation(() => new Promise(() => {}));

    renderSkillPage();

    expect(screen.getByText('Загрузка навыка...')).toBeInTheDocument();
    expect(screen.queryByText('Страница не найдена')).not.toBeInTheDocument();
    expect(screen.queryByText('Навык не найден')).not.toBeInTheDocument();
    expect(screen.queryByText('Не удалось загрузить навык')).not.toBeInTheDocument();
  });

  it('показывает ошибку, если 404 вернул профиль автора, а не навык', async () => {
    vi.mocked(getUserByIdApi).mockRejectedValue(
      Object.assign(new Error('Пользователь не найден'), { statusCode: 404 }),
    );

    renderSkillPage();

    expect(await screen.findByText('Пользователь не найден')).toBeInTheDocument();
    expect(screen.queryByText('Страница не найдена')).not.toBeInTheDocument();
  });

  it('запрашивает похожих пользователей и показывает блок', async () => {
    vi.mocked(getSimilarUsersApi).mockResolvedValue([similarUser]);

    renderSkillPage();

    expect(await screen.findByTestId('same-offers')).toHaveTextContent('Мария');
    expect(getSimilarUsersApi).toHaveBeenCalledWith('42');
  });

  it('не показывает блок, если похожих пользователей нет', async () => {
    renderSkillPage();

    expect(await screen.findByText('Иван')).toBeInTheDocument();
    await waitFor(() => expect(getSimilarUsersApi).toHaveBeenCalledWith('42'));
    expect(screen.queryByTestId('same-offers')).not.toBeInTheDocument();
  });

  it('не показывает блок, если запрос похожих пользователей завершился ошибкой', async () => {
    vi.mocked(getSimilarUsersApi).mockRejectedValue(new Error('Ошибка запроса'));

    renderSkillPage();

    expect(await screen.findByText('Иван')).toBeInTheDocument();
    await waitFor(() => expect(getSimilarUsersApi).toHaveBeenCalledWith('42'));
    expect(screen.queryByTestId('same-offers')).not.toBeInTheDocument();
  });
});
