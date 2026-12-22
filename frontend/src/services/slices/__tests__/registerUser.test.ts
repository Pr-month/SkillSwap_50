import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSkillApi, registerUserApi, uploadImagesApi } from '@/api/skillSwapApi';
import { setCookie } from '@/shared/utils/cookies';
import {
  getRegisterUserData,
  registerUser,
  type TFullRegistrationData,
} from '../registrationSlice';

vi.mock('@/api/skillSwapApi', () => ({
  createSkillApi: vi.fn(),
  registerUserApi: vi.fn(),
  uploadImagesApi: vi.fn(),
}));

vi.mock('@/shared/utils/cookies', () => ({
  setCookie: vi.fn(),
}));

const registrationData: TFullRegistrationData = {
  email: 'anna@example.com',
  password: 'password123',
  avatar: 'data:image/png;base64,avatar',
  name: 'Анна',
  birthdate: '15.05.1990',
  gender: 'Женский',
  city: 'Казань',
  cityId: 42,
  categories: ['Бизнес и карьера'],
  subcategories: ['Продажи и переговоры'],
  skillName: 'Продажи',
  skillCategory: 'Бизнес и карьера',
  skillSubCategory: 'Продажи и переговоры',
  description: 'Научу продавать',
  images: ['data:image/png;base64,aGVsbG8=', 'data:image/jpeg;base64,d29ybGQ='],
  customSkillId: 'custom-skill-id',
  subcategoryId: 'subcategory-id',
  categoryId: 7,
  userId: 'user-id',
};

const registeredUser = {
  id: 7,
  name: 'Анна',
  email: 'anna@example.com',
  about: null,
  birthdate: '1990-05-15',
  city: { id: 42, name: 'Казань' },
  gender: 'FEMALE' as const,
  avatar: '/uploads/avatar.png',
};

describe('registerUser', () => {
  afterEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('собирает только данные профиля и преобразует город, пол и дату', () => {
    const payload = getRegisterUserData(registrationData);

    expect(payload).toEqual({
      name: 'Анна',
      email: 'anna@example.com',
      password: 'password123',
      avatar: 'data:image/png;base64,avatar',
      birthdate: '1990-05-15',
      cityId: 42,
      gender: 'FEMALE',
    });
    expect(payload).not.toHaveProperty('city');
    expect(payload).not.toHaveProperty('categories');
    expect(payload).not.toHaveProperty('subcategories');
    expect(payload).not.toHaveProperty('skillName');
    expect(payload).not.toHaveProperty('description');
    expect(payload).not.toHaveProperty('images');
  });

  it('отправляет преобразованные данные и сохраняет пользователя и оба токена', async () => {
    (registerUserApi as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: registeredUser,
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
    (uploadImagesApi as ReturnType<typeof vi.fn>).mockResolvedValue([
      '/uploads/first.png',
      '/uploads/second.jpg',
    ]);

    const result = await registerUser(registrationData)(vi.fn(), () => ({}), undefined);

    expect(result.type).toBe(registerUser.fulfilled.type);
    expect(registerUserApi).toHaveBeenCalledWith({
      name: 'Анна',
      email: 'anna@example.com',
      password: 'password123',
      avatar: 'data:image/png;base64,avatar',
      birthdate: '1990-05-15',
      cityId: 42,
      gender: 'FEMALE',
    });
    expect(createSkillApi).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 7,
        skillImages: ['/uploads/first.png', '/uploads/second.jpg'],
      }),
    );
    expect(uploadImagesApi).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'skill-image-1.png', type: 'image/png' }),
      expect.objectContaining({ name: 'skill-image-2.jpg', type: 'image/jpeg' }),
    ]);
    expect(setCookie).toHaveBeenCalledWith('accessToken', 'access-token');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-token');
    expect(result.payload).toEqual({
      user: registeredUser,
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      skillImages: ['/uploads/first.png', '/uploads/second.jpg'],
    });
  });

  it('загружает изображения только после сохранения токенов регистрации', async () => {
    (registerUserApi as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: registeredUser,
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
    let refreshTokenAtUpload: string | null = null;
    (uploadImagesApi as ReturnType<typeof vi.fn>).mockImplementation(async () => {
      refreshTokenAtUpload = localStorage.getItem('refreshToken');
      return ['/uploads/first.png', '/uploads/second.jpg'];
    });

    await registerUser(registrationData)(vi.fn(), () => ({}), undefined);

    expect(setCookie).toHaveBeenCalledWith('accessToken', 'access-token');
    expect(refreshTokenAtUpload).toBe('refresh-token');
    expect((registerUserApi as ReturnType<typeof vi.fn>).mock.invocationCallOrder[0]).toBeLessThan(
      (uploadImagesApi as ReturnType<typeof vi.fn>).mock.invocationCallOrder[0],
    );
  });

  it('не отменяет регистрацию, если изображения навыка не удалось загрузить', async () => {
    (registerUserApi as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: registeredUser,
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
    (uploadImagesApi as ReturnType<typeof vi.fn>).mockRejectedValue({
      statusCode: 500,
      message: 'Не удалось сохранить изображение',
    });

    const result = await registerUser(registrationData)(vi.fn(), () => ({}), undefined);

    expect(result.type).toBe(registerUser.fulfilled.type);
    expect(result.payload).toEqual({
      user: registeredUser,
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      skillImages: [],
      skillImagesError: 'Не удалось сохранить изображение',
    });
    expect(setCookie).toHaveBeenCalledWith('accessToken', 'access-token');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-token');
  });

  it('не сохраняет токены и пользователя при ошибке регистрации', async () => {
    const error = { statusCode: 409, message: 'Пользователь с таким email уже существует' };
    (registerUserApi as ReturnType<typeof vi.fn>).mockRejectedValue(error);

    const result = await registerUser(registrationData)(vi.fn(), () => ({}), undefined);

    expect(result.type).toBe(registerUser.rejected.type);
    expect(result.payload).toEqual(error);
    expect(setCookie).not.toHaveBeenCalled();
    expect(uploadImagesApi).not.toHaveBeenCalled();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });
});
