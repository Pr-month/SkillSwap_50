/** Минимальная длина пароля, которую требует бэкенд при регистрации. */
export const PASSWORD_MIN_LENGTH = 8;

export const validateEmail = (value: string): string => {
  if (!value.trim()) return 'Поле Email обязательно для заполнения';
  if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(value)) {
    return 'Некорректный формат email';
  }
  return '';
};

export const validatePassword = (value: string): string => {
  if (!value.trim()) return 'Поле Пароль обязательно для заполнения';
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Пароль должен содержать минимум ${PASSWORD_MIN_LENGTH} символов`;
  }
  return '';
};
