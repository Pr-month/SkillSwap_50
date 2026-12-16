import { describe, expect, test } from 'vitest';
import { dataUrlToFile, dataUrlsToFiles } from '../imageFile';

describe('imageFile', () => {
  test('восстанавливает File из data url', () => {
    const file = dataUrlToFile('data:image/png;base64,aGVsbG8=', 'skill.png');

    expect(file).toBeInstanceOf(File);
    expect(file.name).toBe('skill.png');
    expect(file.type).toBe('image/png');
    expect(file.size).toBe(5);
  });

  test('создаёт файлы в порядке выбора и выбирает расширение по mime-типу', () => {
    const files = dataUrlsToFiles([
      'data:image/png;base64,aGVsbG8=',
      'data:image/jpeg;base64,d29ybGQ=',
    ]);

    expect(files.map(file => file.name)).toEqual(['skill-image-1.png', 'skill-image-2.jpg']);
    expect(files.map(file => file.type)).toEqual(['image/png', 'image/jpeg']);
  });

  test('отклоняет некорректный data url', () => {
    expect(() => dataUrlToFile('not-a-data-url', 'skill.png')).toThrow(
      'Не удалось подготовить изображение к загрузке',
    );
  });
});
