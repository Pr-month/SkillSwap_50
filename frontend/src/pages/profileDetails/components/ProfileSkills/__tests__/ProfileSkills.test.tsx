import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileSkills } from '../ProfileSkills';
import {
  deleteSkillApi,
  getSkillsByAuthorApi,
  updateSkillApi,
  uploadImagesApi,
} from '@/api/skillSwapApi';
import authSlice, { userSliceActions } from '@/services/slices/authSlice';
import type { User } from '@/entities/user/model/types';

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    deleteSkillApi: vi.fn(),
    getSkillsByAuthorApi: vi.fn(),
    updateSkillApi: vi.fn(),
    uploadImagesApi: vi.fn(),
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

const skill = {
  id: 42,
  name: 'Старое название',
  description: 'Старое описание навыка',
  skillImages: ['/uploads/old.png'],
  authorId: 7,
  likedByUserIds: [],
};

const updatedSkill = {
  ...skill,
  name: 'Новое название',
  description: 'Новое описание навыка',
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

describe('ProfileSkills: редактирование навыка', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSkillsByAuthorApi).mockResolvedValue([skill]);
    vi.mocked(updateSkillApi).mockResolvedValue(updatedSkill);
    vi.mocked(uploadImagesApi).mockResolvedValue([]);
    vi.mocked(deleteSkillApi).mockResolvedValue({ id: 42 });
  });

  it('отправляет только изменённые name и description и не принимает категорию', async () => {
    renderProfileSkills();

    await screen.findByText('Старое название');
    expect(getSkillsByAuthorApi).toHaveBeenCalledWith('7');

    fireEvent.click(screen.getByRole('button', { name: 'Изменить навык' }));

    expect(screen.queryByText('Категория:')).not.toBeInTheDocument();
    expect(screen.queryByText('Подкатегория:')).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Название навыка'), {
      target: { value: 'Новое название' },
    });
    fireEvent.change(screen.getByPlaceholderText('Описание навыка'), {
      target: { value: 'Новое описание навыка' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(updateSkillApi).toHaveBeenCalledWith(42, {
        name: 'Новое название',
        description: 'Новое описание навыка',
      });
    });
    expect(vi.mocked(updateSkillApi).mock.calls[0][1]).not.toHaveProperty('categoryId');
    expect(await screen.findByText('Новое название')).toBeInTheDocument();
  });

  it('заменяет изображения: удаляет старое и загружает новое', async () => {
    const { container } = renderProfileSkills();

    await screen.findByText('Старое название');
    fireEvent.click(screen.getByRole('button', { name: 'Изменить навык' }));

    expect(screen.getByAltText('Изображение навыка 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Удалить изображение 1' }));

    const file = new File(['image'], 'new.png', { type: 'image/png' });
    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).not.toBeNull();
    fireEvent.change(fileInput!, { target: { files: [file] } });

    vi.mocked(uploadImagesApi).mockResolvedValue(['/uploads/new.png']);
    vi.mocked(updateSkillApi).mockResolvedValue({
      ...skill,
      skillImages: ['/uploads/new.png'],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(uploadImagesApi).toHaveBeenCalledWith([file]);
    });
    await waitFor(() => {
      expect(updateSkillApi).toHaveBeenCalledWith(42, {
        skillImages: ['/uploads/new.png'],
      });
    });
  });

  it('показывает ошибку бэкенда и оставляет форму открытой', async () => {
    vi.mocked(updateSkillApi).mockRejectedValue({
      statusCode: 403,
      message: 'Можно обновлять только свои навыки',
    });
    renderProfileSkills();

    await screen.findByText('Старое название');
    fireEvent.click(screen.getByRole('button', { name: 'Изменить навык' }));
    fireEvent.change(screen.getByPlaceholderText('Название навыка'), {
      target: { value: 'Новое название' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Можно обновлять только свои навыки')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Название навыка')).toBeInTheDocument();
  });

  it('показывает ошибку загрузки списка навыков', async () => {
    vi.mocked(getSkillsByAuthorApi).mockRejectedValue({
      message: 'Сервер недоступен',
    });
    renderProfileSkills();

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен');
  });
});

describe('ProfileSkills: удаление навыка', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSkillsByAuthorApi).mockResolvedValue([skill]);
    vi.mocked(deleteSkillApi).mockResolvedValue({ id: 42 });
  });

  it('вызывает DELETE только после подтверждения и убирает навык из списка', async () => {
    renderProfileSkills();

    await screen.findByText('Старое название');
    fireEvent.click(screen.getByRole('button', { name: 'Удалить навык' }));

    expect(deleteSkillApi).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Удалить навык?' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }));

    await waitFor(() => {
      expect(deleteSkillApi).toHaveBeenCalledWith(42);
    });
    await waitFor(() => {
      expect(screen.queryByText('Старое название')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Навыки не указаны')).toBeInTheDocument();
  });

  it('не удаляет навык при отмене', async () => {
    renderProfileSkills();

    await screen.findByText('Старое название');
    fireEvent.click(screen.getByRole('button', { name: 'Удалить навык' }));
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));

    expect(deleteSkillApi).not.toHaveBeenCalled();
    expect(screen.getByText('Старое название')).toBeInTheDocument();
  });

  it('оставляет навык и показывает ошибку, если DELETE завершился ошибкой', async () => {
    vi.mocked(deleteSkillApi).mockRejectedValue({
      message: 'Можно удалять только свои навыки',
    });
    renderProfileSkills();

    await screen.findByText('Старое название');
    fireEvent.click(screen.getByRole('button', { name: 'Удалить навык' }));
    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }));

    expect(await screen.findByText('Можно удалять только свои навыки')).toBeInTheDocument();
    expect(screen.getByText('Старое название')).toBeInTheDocument();
  });
});
