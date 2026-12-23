import { describe, expect, test } from 'vitest';
import type { TSkillDetails } from '@/api/skillSwapApi';
import {
  MAX_SKILL_IMAGE_SIZE,
  buildSkillUpdatePayload,
  toSkillFormValues,
  validateSkillForm,
  validateSkillImageFiles,
} from '../profileSkills.utils';

const skill: TSkillDetails = {
  id: 42,
  name: 'Старое название',
  description: 'Старое описание навыка',
  skillImages: ['/uploads/old.png'],
  authorId: 7,
  likedByUserIds: [],
};

describe('profileSkills.utils', () => {
  test('переносит навык из API в значения формы', () => {
    expect(toSkillFormValues({ ...skill, description: null, skillImages: null })).toEqual({
      name: 'Старое название',
      description: '',
      images: [],
    });
  });

  test('отправляет только изменённые name и description', () => {
    expect(
      buildSkillUpdatePayload(skill, {
        name: 'Новое название',
        description: 'Новое описание навыка',
        images: ['/uploads/old.png'],
      }),
    ).toEqual({
      name: 'Новое название',
      description: 'Новое описание навыка',
    });
  });

  test('добавляет загруженные изображения и умеет отправить пустой список', () => {
    expect(
      buildSkillUpdatePayload(
        skill,
        {
          name: skill.name,
          description: skill.description ?? '',
          images: [],
        },
        ['/uploads/new.png'],
      ),
    ).toEqual({
      skillImages: ['/uploads/new.png'],
    });
  });

  test('не включает categoryId в тело обновления', () => {
    const payload = buildSkillUpdatePayload(skill, {
      name: 'Новое название',
      description: skill.description ?? '',
      images: skill.skillImages ?? [],
    });

    expect(payload).not.toHaveProperty('categoryId');
  });

  test('проверяет название, описание и количество изображений', () => {
    const errors = validateSkillForm(
      skill,
      {
        name: '   ',
        description: 'Коротко',
        images: ['/uploads/1.png', '/uploads/2.png', '/uploads/3.png', '/uploads/4.png'],
      },
      1,
    );

    expect(errors.name).toBe('Укажите название навыка');
    expect(errors.description).toBe('Описание должно содержать минимум 10 символов');
    expect(errors.images).toBe('Можно загрузить максимум 4 изображения');
  });

  test('не валидирует неизменённое описание навыка', () => {
    expect(
      validateSkillForm(
        skill,
        {
          name: skill.name,
          description: skill.description ?? '',
          images: skill.skillImages ?? [],
        },
        0,
      ),
    ).toEqual({});
  });

  test('проверяет тип, размер и количество новых изображений', () => {
    const image = new File(['image'], 'image.png', { type: 'image/png' });

    expect(validateSkillImageFiles([image], 0)).toBeUndefined();
    expect(validateSkillImageFiles([image], 4)).toBe('Можно загрузить максимум 4 изображения');
    expect(
      validateSkillImageFiles([new File(['image'], 'image.svg', { type: 'image/svg+xml' })], 0),
    ).toBe('Можно загрузить только jpeg, png, gif или webp');
    expect(
      validateSkillImageFiles(
        [new File([new Uint8Array(MAX_SKILL_IMAGE_SIZE + 1)], 'big.png', { type: 'image/png' })],
        0,
      ),
    ).toBe('Максимальный размер файла 2MB');
  });
});
