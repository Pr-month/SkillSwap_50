import type { TCity, TUpdateProfileData } from '@/api/skillSwapApi';

export type ProfileFormGender = 'male' | 'female';

export type ProfileFormValues = {
  name: string;
  about: string;
  birthDate: string;
  gender: ProfileFormGender;
  city: string;
};

/**
 * Собирает тело PATCH /users/me только из полей, которые отличаются
 * от исходных значений формы.
 */
export const buildProfileUpdatePayload = (
  values: ProfileFormValues,
  initialValues: ProfileFormValues,
  cityId?: number,
): TUpdateProfileData => {
  const payload: TUpdateProfileData = {};

  if (values.name !== initialValues.name) {
    payload.name = values.name;
  }

  if (values.about !== initialValues.about) {
    payload.about = values.about;
  }

  if (values.birthDate !== initialValues.birthDate) {
    payload.birthdate = values.birthDate;
  }

  if (values.gender !== initialValues.gender) {
    payload.gender = values.gender === 'male' ? 'MALE' : 'FEMALE';
  }

  if (values.city !== initialValues.city && cityId !== undefined) {
    payload.cityId = cityId;
  }

  return payload;
};

/** Находит id города по точному названию среди результатов поиска. */
export const getCityIdByName = (cities: TCity[], cityName: string): number | undefined =>
  cities.find(city => city.name === cityName)?.id;
