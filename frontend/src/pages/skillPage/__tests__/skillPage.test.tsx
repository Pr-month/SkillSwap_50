import { render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkillPage from '../skillPage';
import { getSkillByIdApi, getUserByIdApi } from '@/api/skillSwapApi';
import authSlice from '@/services/slices/authSlice';
import { exchangeReducer } from '@/services/slices/exchangeSlice';
import likeReducer from '@/services/slices/likeSlice';

vi.mock('@/widgets/skillCard/skillCard', () => ({
  default: () => <div data-testid="skill-card" />,
}));

vi.mock('@/widgets/sameOffers/sameOffers', () => ({
  default: () => <div data-testid="same-offers" />,
}));

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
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
});
