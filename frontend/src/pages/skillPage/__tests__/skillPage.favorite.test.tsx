import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkillPage from '../skillPage';
import {
  getSimilarUsersApi,
  getSkillByIdApi,
  getUserByIdApi,
  removeSkillFromFavoriteApi,
} from '@/api/skillSwapApi';
import authSlice, { userSliceActions } from '@/services/slices/authSlice';
import { exchangeReducer } from '@/services/slices/exchangeSlice';
import likeReducer from '@/services/slices/likeSlice';
import type { User } from '@/entities/user/model/types';

vi.mock('@/widgets/sameOffers/sameOffers', () => ({
  default: () => <div data-testid="same-offers" />,
}));

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    getSimilarUsersApi: vi.fn(),
    getSkillByIdApi: vi.fn(),
    getUserByIdApi: vi.fn(),
    removeSkillFromFavoriteApi: vi.fn(),
  };
});

const skill = {
  id: 42,
  name: 'Игра на барабанах',
  description: 'Научу играть с нуля',
  skillImages: [],
  authorId: 7,
  likedByUserIds: ['1'],
};

const author = {
  id: 7,
  name: 'Иван',
  about: null,
  city: { id: 1, name: 'Санкт-Петербург' },
  gender: 'MALE' as const,
  avatar: null,
  age: 34,
};

const currentUser = {
  _id: '1',
  name: 'Анна',
  image: '',
  city: 'Москва',
  gender: 'female',
  birthdayDate: '',
  description: '',
  likes: [],
  createdAt: '',
  wantsToLearn: [],
} as unknown as User;

const renderSkillPage = () => {
  const store = configureStore({
    reducer: {
      authUser: authSlice.reducer,
      exchange: exchangeReducer,
      likes: likeReducer,
    },
  });
  store.dispatch(userSliceActions.setUserData(currentUser));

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

describe('SkillPage: удаление навыка из избранного', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.mocked(getSimilarUsersApi).mockResolvedValue([]);
    vi.mocked(getSkillByIdApi).mockResolvedValue(skill);
    vi.mocked(getUserByIdApi).mockResolvedValue(author);
    vi.mocked(removeSkillFromFavoriteApi).mockResolvedValue({
      ...skill,
      likedByUserIds: [],
    });
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('закрашивает сердечко, если текущий пользователь уже добавил навык в избранное', async () => {
    renderSkillPage();

    expect(await screen.findByTestId('like-button')).toHaveAttribute(
      'aria-label',
      'Убрать лайк',
    );
  });

  it('по клику на закрашенное сердечко отправляет DELETE и снимает лайк', async () => {
    renderSkillPage();
    const likeButton = await screen.findByTestId('like-button');
    await waitFor(() => expect(likeButton).toHaveAttribute('aria-label', 'Убрать лайк'));

    fireEvent.click(likeButton);

    await waitFor(() => expect(removeSkillFromFavoriteApi).toHaveBeenCalledWith('42'));
    await waitFor(() => expect(likeButton).toHaveAttribute('aria-label', 'Понравилось'));
  });

  it('оставляет лайк, если DELETE завершился ошибкой', async () => {
    vi.mocked(removeSkillFromFavoriteApi).mockRejectedValue(
      new Error('Не удалось убрать навык из избранного'),
    );
    renderSkillPage();
    const likeButton = await screen.findByTestId('like-button');
    await waitFor(() => expect(likeButton).toHaveAttribute('aria-label', 'Убрать лайк'));

    fireEvent.click(likeButton);

    await waitFor(() => expect(removeSkillFromFavoriteApi).toHaveBeenCalledWith('42'));
    expect(likeButton).toHaveAttribute('aria-label', 'Убрать лайк');
  });
});
