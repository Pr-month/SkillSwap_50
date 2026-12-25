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
  name: 'Игра на гитаре',
  description: 'Учу играть с нуля',
  skillImages: ['/uploads/guitar.png'],
  authorId: 7,
  likedByUserIds: [],
};

const updatedSkill = {
  ...skill,
  name: 'Новое название',
  description: 'Новое описание навыка',
};

const renderProfileSkills = (withUser = true) => {
  const store = configureStore({
    reducer: { authUser: authSlice.reducer },
  });

  if (withUser) {
    store.dispatch(userSliceActions.setUserData(currentUser));
  }

  return render(
    <Provider store={store}>
      <ProfileSkills />
    </Provider>,
  );
};

const clickButton = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSkillsByAuthorApi).mockResolvedValue([skill]);
  vi.mocked(updateSkillApi).mockResolvedValue(updatedSkill);
  vi.mocked(uploadImagesApi).mockResolvedValue([]);
  vi.mocked(deleteSkillApi).mockResolvedValue({ id: skill.id });
});

describe('ProfileSkills: свои навыки', () => {
  it('загружает навыки текущего пользователя и выводит их', async () => {
    renderProfileSkills();

    expect(await screen.findByText(skill.name)).toBeInTheDocument();
    expect(screen.getByText(skill.description)).toBeInTheDocument();
    const image = screen.getByAltText(`${skill.name}: изображение 1`);
    expect(image.getAttribute('src')).toMatch(/\/uploads\/guitar\.png$/);
    expect(getSkillsByAuthorApi).toHaveBeenCalledWith(currentUser._id);
  });

  it('показывает пустое состояние, если навыков нет', async () => {
    vi.mocked(getSkillsByAuthorApi).mockResolvedValue([]);
    renderProfileSkills();

    expect(await screen.findByText('Навыки не указаны')).toBeInTheDocument();
    expect(getSkillsByAuthorApi).toHaveBeenCalledWith(currentUser._id);
    expect(screen.queryByText(skill.name)).not.toBeInTheDocument();
  });

  it('показывает ошибку загрузки списка навыков', async () => {
    vi.mocked(getSkillsByAuthorApi).mockRejectedValue({
      message: 'Сервер недоступен',
    });
    renderProfileSkills();

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен');
  });

  it('не запрашивает навыки, пока пользователь не загружен', async () => {
    renderProfileSkills(false);

    expect(await screen.findByText('Навыки не указаны')).toBeInTheDocument();
    expect(getSkillsByAuthorApi).not.toHaveBeenCalled();
  });
});

describe('ProfileSkills: редактирование навыка', () => {
  it('отправляет только изменённые name и description без категории', async () => {
    renderProfileSkills();
    await screen.findByText(skill.name);
    clickButton('Изменить навык');

    expect(screen.queryByText('Категория:')).not.toBeInTheDocument();
    expect(screen.queryByText('Подкатегория:')).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Название навыка'), {
      target: { value: updatedSkill.name },
    });
    fireEvent.change(screen.getByPlaceholderText('Описание навыка'), {
      target: { value: updatedSkill.description },
    });
    clickButton('Сохранить');

    expect(await screen.findByText(updatedSkill.name)).toBeInTheDocument();
    expect(updateSkillApi).toHaveBeenCalledWith(skill.id, {
      name: updatedSkill.name,
      description: updatedSkill.description,
    });
    expect(vi.mocked(updateSkillApi).mock.calls[0][1]).not.toHaveProperty('categoryId');
  });

  it('удаляет старое изображение и загружает новое', async () => {
    const { container } = renderProfileSkills();
    await screen.findByText(skill.name);
    clickButton('Изменить навык');

    expect(screen.getByAltText('Изображение навыка 1')).toBeInTheDocument();
    clickButton('Удалить изображение 1');

    const file = new File(['image'], 'new.png', { type: 'image/png' });
    const fileInput = container.querySelector('input[type="file"]');
    if (!fileInput) throw new Error('Не найдено поле загрузки изображения');

    const skillImages = ['/uploads/new.png'];
    vi.mocked(uploadImagesApi).mockResolvedValue(skillImages);
    vi.mocked(updateSkillApi).mockResolvedValue({ ...skill, skillImages });
    fireEvent.change(fileInput, { target: { files: [file] } });
    clickButton('Сохранить');

    await waitFor(() => {
      expect(uploadImagesApi).toHaveBeenCalledWith([file]);
      expect(updateSkillApi).toHaveBeenCalledWith(skill.id, { skillImages });
    });
  });

  it('показывает ошибку бэкенда и оставляет форму открытой', async () => {
    vi.mocked(updateSkillApi).mockRejectedValue({
      statusCode: 403,
      message: 'Можно обновлять только свои навыки',
    });
    renderProfileSkills();
    await screen.findByText(skill.name);
    clickButton('Изменить навык');
    fireEvent.change(screen.getByPlaceholderText('Название навыка'), {
      target: { value: updatedSkill.name },
    });
    clickButton('Сохранить');

    expect(await screen.findByText('Можно обновлять только свои навыки')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Название навыка')).toBeInTheDocument();
  });
});

describe('ProfileSkills: удаление навыка', () => {
  it('вызывает DELETE только после подтверждения и убирает навык из списка', async () => {
    renderProfileSkills();
    await screen.findByText(skill.name);
    clickButton('Удалить навык');

    expect(deleteSkillApi).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Удалить навык?' })).toBeInTheDocument();
    clickButton('Удалить');

    expect(await screen.findByText('Навыки не указаны')).toBeInTheDocument();
    expect(deleteSkillApi).toHaveBeenCalledWith(skill.id);
    expect(screen.queryByText(skill.name)).not.toBeInTheDocument();
  });

  it('не удаляет навык при отмене', async () => {
    renderProfileSkills();
    await screen.findByText(skill.name);
    clickButton('Удалить навык');
    clickButton('Отмена');

    expect(deleteSkillApi).not.toHaveBeenCalled();
    expect(screen.getByText(skill.name)).toBeInTheDocument();
  });

  it('оставляет навык и показывает ошибку, если DELETE завершился ошибкой', async () => {
    vi.mocked(deleteSkillApi).mockRejectedValue({
      message: 'Можно удалять только свои навыки',
    });
    renderProfileSkills();
    await screen.findByText(skill.name);
    clickButton('Удалить навык');
    clickButton('Удалить');

    expect(await screen.findByText('Можно удалять только свои навыки')).toBeInTheDocument();
    expect(screen.getByText(skill.name)).toBeInTheDocument();
  });
});
