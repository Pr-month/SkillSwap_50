import { describe, expect, test } from 'vitest';
import { getErrorMessage, getErrorStatus } from '../errorMessage';

describe('getErrorMessage', () => {
  test('возвращает строку из message', () => {
    expect(getErrorMessage({ statusCode: 401, message: 'Неверный email или пароль' })).toBe(
      'Неверный email или пароль',
    );
  });

  test('объединяет массив сообщений из message', () => {
    expect(
      getErrorMessage({
        statusCode: 400,
        message: ['Некорректный email', 'Пароль слишком короткий'],
      }),
    ).toBe('Некорректный email, Пароль слишком короткий');
  });

  test('возвращает текст ошибки, если пришла строка', () => {
    expect(getErrorMessage('Ошибка валидации')).toBe('Ошибка валидации');
  });

  test('возвращает message обычного Error', () => {
    expect(getErrorMessage(new Error('Ошибка сети'))).toBe('Ошибка сети');
  });

  test('возвращает fallback, если сообщение отсутствует', () => {
    expect(getErrorMessage({ statusCode: 500 }, 'Ошибка при отправке формы')).toBe(
      'Ошибка при отправке формы',
    );
    expect(getErrorMessage(null, 'Ошибка при отправке формы')).toBe('Ошибка при отправке формы');
  });
});

describe('getErrorStatus', () => {
  test('возвращает статус из ответа бэкенда', () => {
    expect(getErrorStatus({ statusCode: 409, message: 'Email занят' })).toBe(409);
  });

  test('возвращает HTTP-статус из ошибки API', () => {
    expect(getErrorStatus({ status: 404 })).toBe(404);
  });

  test('возвращает undefined, если статуса нет', () => {
    expect(getErrorStatus(new Error('Ошибка сети'))).toBeUndefined();
    expect(getErrorStatus(null)).toBeUndefined();
    expect(getErrorStatus('Ошибка')).toBeUndefined();
  });
});
