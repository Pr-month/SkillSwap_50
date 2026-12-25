import { describe, expect, it } from 'vitest';
import {
  buildProfileUpdatePayload,
  getCityIdByName,
  type ProfileFormValues,
} from '../profileForm.utils';

const initialValues: ProfileFormValues = {
  name: 'Анна',
  about: 'Старое описание',
  birthDate: '1990-01-01',
  gender: 'female',
  city: 'Москва',
};

describe('buildProfileUpdatePayload', () => {
  it('не отправляет поля, которые не изменились', () => {
    expect(buildProfileUpdatePayload(initialValues, initialValues)).toEqual({});
  });

  it('передаёт только изменённые поля в формате PATCH /users/me', () => {
    const payload = buildProfileUpdatePayload(
      {
        ...initialValues,
        name: 'Мария',
        about: 'Новое описание',
        birthDate: '1991-02-03',
        gender: 'male',
        city: 'Казань',
      },
      initialValues,
      42,
    );

    expect(payload).toEqual({
      name: 'Мария',
      about: 'Новое описание',
      birthdate: '1991-02-03',
      gender: 'MALE',
      cityId: 42,
    });
  });

  it('не добавляет cityId, если город не менялся', () => {
    const payload = buildProfileUpdatePayload(
      { ...initialValues, name: 'Мария' },
      initialValues,
      42,
    );

    expect(payload).toEqual({ name: 'Мария' });
  });
});

describe('getCityIdByName', () => {
  it('возвращает id только для точного совпадения названия', () => {
    const cities = [
      { id: 1, name: 'Казань-2' },
      { id: 2, name: 'Казань' },
    ];

    expect(getCityIdByName(cities, 'Казань')).toBe(2);
    expect(getCityIdByName(cities, 'Москва')).toBeUndefined();
  });
});
