import { render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileSkills } from '../ProfileSkills';
import { getSkillsByAuthorApi } from '@/api/skillSwapApi';
import authSlice, { userSliceActions } from '@/services/slices/authSlice';
import type { User } from '@/entities/user/model/types';

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    getSkillsByAuthorApi: vi.fn(),
  };
});

const currentUser = {
  _id: '7',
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

const ownSkill = {
  id: 42,
  name: 'Игра на гитаре',
  description: 'Учу играть с нуля',
  skillImages: ['/uploads/guitar.png'],
  authorId: 7,
  likedByUserIds: [],
};

const renderProfileSkills = () => {
  const store = configureStore({
    reducer: {
      authUser: authSlice.reducer,
    },
  });
  store.dispatch(userSliceActions.setUserData(currentUser));

  return render(
    <Provider store={store}>
      <ProfileSkills />
    </Provider>,
  );
};

describe('ProfileSkills: свои навыки', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSkillsByAuthorApi).mockResolvedValue([ownSkill]);
  });

  it('загружает навыки текущего пользователя и выводит их', async () => {
    renderProfileSkills();

    expect(await screen.findByText('Игра на гитаре')).toBeInTheDocument();
    expect(screen.getByText('Учу играть с нуля')).toBeInTheDocument();
    expect(screen.getByAltText('Игра на гитаре: изображение 1')).toHaveAttribute(
      'src',
      '/uploads/guitar.png',
    );
    expect(getSkillsByAuthorApi).toHaveBeenCalledWith('7');
  });

  it('показывает пустое состояние, если навыков нет', async () => {
    vi.mocked(getSkillsByAuthorApi).mockResolvedValue([]);
    renderProfileSkills();

    expect(await screen.findByText('Навыки не указаны')).toBeInTheDocument();
    expect(screen.queryByText('Игра на гитаре')).not.toBeInTheDocument();
  });

  it('показывает ошибку загрузки навыков', async () => {
    vi.mocked(getSkillsByAuthorApi).mockRejectedValue({
      message: 'Сервер недоступен',
    });
    renderProfileSkills();

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен');
  });

  it('не запрашивает навыки, пока пользователь не загружен', async () => {
    const store = configureStore({
      reducer: {
        authUser: authSlice.reducer,
      },
    });

    render(
      <Provider store={store}>
        <ProfileSkills />
      </Provider>,
    );

    expect(await screen.findByText('Навыки не указаны')).toBeInTheDocument();
    expect(getSkillsByAuthorApi).not.toHaveBeenCalled();
  });
});
