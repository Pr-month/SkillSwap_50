export type TApiError = {
  statusCode?: number;
  status?: number;
  message?: string | string[];
  error?: string;
  timestamp?: string;
  path?: string;
};

/** Возвращает HTTP-статус ошибки бэкенда, если он есть в ответе. */
export const getErrorStatus = (error: unknown): number | undefined => {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  const { statusCode, status } = error as TApiError;
  if (typeof statusCode === 'number') {
    return statusCode;
  }
  return typeof status === 'number' ? status : undefined;
};

const joinMessages = (messages: unknown[]): string =>
  messages
    .filter((item): item is string => typeof item === 'string')
    .map(item => item.trim())
    .filter(Boolean)
    .join(', ');

/**
 * Приводит ошибку бэкенда к тексту.
 * В поле message бэкенд может вернуть как строку, так и массив строк.
 */
export const getErrorMessage = (error: unknown, fallback = 'Произошла ошибка'): string => {
  if (typeof error === 'string') {
    return error.trim() || fallback;
  }

  if (Array.isArray(error)) {
    return joinMessages(error) || fallback;
  }

  if (error && typeof error === 'object') {
    const { message } = error as TApiError;
    if (Array.isArray(message)) {
      return joinMessages(message) || fallback;
    }
    if (typeof message === 'string' && message.trim()) {
      return message.trim();
    }
  }

  return fallback;
};
