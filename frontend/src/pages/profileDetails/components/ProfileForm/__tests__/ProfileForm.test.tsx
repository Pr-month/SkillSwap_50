import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileForm } from '../ProfileForm';
import { getCitiesApi, updateProfileApi } from '@/api/skillSwapApi';
import authSlice, { userSliceActions } from '@/services/slices/authSlice';
import { registrationReducer } from '@/services/slices/registrationSlice';
import type { User } from '@/entities/user/model/types';

const { loginMock } = vi.hoisted(() => ({ loginMock: vi.fn() }));

vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', name: 'Анна', email: 'anna@example.com' },
    login: loginMock,
    logout: vi.fn(),
  }),
}));

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    getCitiesApi: vi.fn(),
    updatePasswordApi: vi.fn(),
    updateProfileApi: vi.fn(),
  };
});

const storedProfile = {
  name: 'Анна',
  email: 'anna@example.com',
  birthdate: '1990-01-01',
  gender: 'Женский',
  city: 'Москва',
  cityId: 1,
  description: 'Старое описание',
  avatar: '',
};

const currentUser = {
  _id: '1',
  name: 'Анна',
  email: 'anna@example.com',
  image: '',
  city: 'Москва',
  gender: 'female',
  birthdayDate: '1990-01-01',
  description: 'Старое описание',
  likes: [],
  createdAt: '',
  wantsToLearn: [],
} as unknown as User;

const savedUser = {
  id: 1,
  name: 'Мария',
  email: 'anna@example.com',
  about: 'Старое описание',
  birthdate: '1990-01-01',
  city: { id: 1, name: 'Москва' },
  gender: 'FEMALE' as const,
  avatar: null,
};

const renderProfileForm = () => {
  const store = configureStore({
    reducer: {
      authUser: authSlice.reducer,
      register: registrationReducer,
    },
  });
  store.dispatch(userSliceActions.setUserData(currentUser));

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/profile/details']}>
        <ProfileForm />
      </MemoryRouter>
    </Provider>,
  );
};

describe('ProfileForm: сохранение личных данных', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('registrationData', JSON.stringify(storedProfile));
    vi.mocked(updateProfileApi).mockResolvedValue(savedUser);
    vi.mocked(getCitiesApi).mockResolvedValue([
      { id: 42, name: 'Казань' },
      { id: 43, name: 'Казань-2' },
    ]);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('отправляет только изменённое поле и сохраняет его после повторного открытия', async () => {
    const { unmount } = renderProfileForm();
    const nameInput = document.querySelector<HTMLInputElement>('input[name="name"]');

    expect(nameInput).not.toBeNull();
    fireEvent.change(nameInput!, { target: { value: 'Мария' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(updateProfileApi).toHaveBeenCalledWith({ name: 'Мария' });
    });
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('registrationData') || '{}').name).toBe('Мария');
    });

    unmount();
    renderProfileForm();

    expect(document.querySelector<HTMLInputElement>('input[name="name"]')?.value).toBe('Мария');
  });

  it('передаёт cityId выбранного города', async () => {
    vi.mocked(updateProfileApi).mockResolvedValue({
      ...savedUser,
      name: 'Анна',
      city: { id: 42, name: 'Казань' },
    });
    renderProfileForm();

    const citySelect = document.querySelector<HTMLSelectElement>('select[name="city"]');
    expect(citySelect).not.toBeNull();
    fireEvent.change(citySelect!, { target: { value: 'Казань' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(updateProfileApi).toHaveBeenCalledWith({ cityId: 42 });
    });
    expect(getCitiesApi).toHaveBeenCalledWith('Казань');
  });

  it('передаёт и сохраняет дату рождения без времени', async () => {
    vi.mocked(updateProfileApi).mockResolvedValue({
      ...savedUser,
      birthdate: '1991-02-03',
    });
    renderProfileForm();

    const birthDateInput = document.querySelector<HTMLInputElement>('input[name="birthDate"]');
    expect(birthDateInput).not.toBeNull();
    fireEvent.change(birthDateInput!, { target: { value: '1991-02-03' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(updateProfileApi).toHaveBeenCalledWith({ birthdate: '1991-02-03' });
    });
    await waitFor(() => {
      expect(document.querySelector<HTMLInputElement>('input[name="birthDate"]')?.value).toBe(
        '1991-02-03',
      );
    });
  });

  it('показывает ошибку, если город не удалось найти', async () => {
    vi.mocked(getCitiesApi).mockResolvedValue([]);
    renderProfileForm();

    const citySelect = document.querySelector<HTMLSelectElement>('select[name="city"]');
    fireEvent.change(citySelect!, { target: { value: 'Казань' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Не удалось найти выбранный город')).toBeInTheDocument();
    expect(updateProfileApi).not.toHaveBeenCalled();
  });
});
