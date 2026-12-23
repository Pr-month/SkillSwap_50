import type { TSkillDetails, TUpdateSkillData } from '@/api/skillSwapApi';

export const MAX_SKILL_IMAGES = 4;
export const MAX_SKILL_IMAGE_SIZE = 2 * 1024 * 1024;
export const ALLOWED_SKILL_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
] as const;

export type TSkillFormValues = {
  name: string;
  description: string;
  images: string[];
};

export type TSkillFormErrors = Partial<Record<'name' | 'description' | 'images' | 'form', string>>;

export const toSkillFormValues = (skill: TSkillDetails): TSkillFormValues => ({
  name: skill.name,
  description: skill.description ?? '',
  images: [...(skill.skillImages ?? [])],
});

const areStringArraysEqual = (left: string[], right: string[]): boolean =>
  left.length === right.length && left.every((value, index) => value === right[index]);

/**
 * Собирает тело PATCH /skills/:id только из изменённых полей.
 * Категорию не отправляем: бэкенд не принимает её при редактировании.
 */
export const buildSkillUpdatePayload = (
  skill: TSkillDetails,
  values: TSkillFormValues,
  uploadedImages: string[] = [],
): TUpdateSkillData => {
  const payload: TUpdateSkillData = {};
  const name = values.name.trim();

  if (name !== skill.name) {
    payload.name = name;
  }

  if (values.description !== (skill.description ?? '')) {
    payload.description = values.description;
  }

  const nextImages = [...values.images, ...uploadedImages];
  if (!areStringArraysEqual(nextImages, skill.skillImages ?? [])) {
    payload.skillImages = nextImages;
  }

  return payload;
};

export const validateSkillForm = (
  skill: TSkillDetails,
  values: TSkillFormValues,
  newImagesCount: number,
): TSkillFormErrors => {
  const errors: TSkillFormErrors = {};
  const name = values.name.trim();

  if (!name) {
    errors.name = 'Укажите название навыка';
  } else if (name.length > 100) {
    errors.name = 'Название навыка должно содержать максимум 100 символов';
  }

  if (values.description !== (skill.description ?? '')) {
    if (values.description.trim().length < 10) {
      errors.description = 'Описание должно содержать минимум 10 символов';
    } else if (values.description.length > 1000) {
      errors.description = 'Описание должно содержать максимум 1000 символов';
    }
  }

  if (values.images.length + newImagesCount > MAX_SKILL_IMAGES) {
    errors.images = `Можно загрузить максимум ${MAX_SKILL_IMAGES} изображения`;
  }

  return errors;
};

export const validateSkillImageFiles = (
  files: File[],
  existingImagesCount: number,
): string | undefined => {
  if (existingImagesCount + files.length > MAX_SKILL_IMAGES) {
    return `Можно загрузить максимум ${MAX_SKILL_IMAGES} изображения`;
  }

  if (files.some(file => !(ALLOWED_SKILL_IMAGE_TYPES as readonly string[]).includes(file.type))) {
    return 'Можно загрузить только jpeg, png, gif или webp';
  }

  if (files.some(file => file.size > MAX_SKILL_IMAGE_SIZE)) {
    return 'Максимальный размер файла 2MB';
  }

  return undefined;
};
