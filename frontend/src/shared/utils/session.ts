import { deleteCookie } from './cookies';

export const SESSION_EXPIRED_EVENT = 'skillswap:session-expired';

/**
 * Очищает токены авторизации и сохранённые данные пользователя.
 * Используется, когда обновить accessToken не удалось.
 */
export const clearAuthSession = () => {
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('accessToken');
  localStorage.removeItem('auth');
  localStorage.removeItem('currentUser');
  localStorage.removeItem('registrationData');
  deleteCookie('accessToken');
};

/**
 * Сообщает приложению, что сессия истекла и нужно предложить войти заново.
 */
export const notifySessionExpired = () => {
  clearAuthSession();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
};
