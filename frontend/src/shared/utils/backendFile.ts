const ABSOLUTE_URL_PATTERN = /^(?:[a-z][a-z\d+\-.]*:)?\/\//i;
const INLINE_URL_PATTERN = /^(?:data|blob):/i;
const UPLOADS_PREFIX = '/uploads/';

/**
 * Приводит путь файла, загруженного на бэкенд, к URL для <img src>.
 *
 * Бэкенд возвращает пути вида /uploads/имя_файла. При относительном
 * VITE_SKILLSWAP_API_URL (по умолчанию /api) путь остаётся относительным:
 * в dev-режиме его проксирует Vite. Если API задан абсолютным URL,
 * файл запрашивается с origin бэкенда.
 */
export const resolveBackendFileUrl = (url?: string | null): string => {
  if (!url) return '';
  if (INLINE_URL_PATTERN.test(url) || ABSOLUTE_URL_PATTERN.test(url)) {
    return url;
  }

  const normalizedUrl = url.startsWith('/') ? url : `/${url}`;
  if (!normalizedUrl.startsWith(UPLOADS_PREFIX)) {
    return url;
  }

  const apiBaseUrl = (import.meta.env.VITE_SKILLSWAP_API_URL || '/api').replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(apiBaseUrl)) {
    return normalizedUrl;
  }

  try {
    return `${new URL(apiBaseUrl).origin}${normalizedUrl}`;
  } catch {
    return normalizedUrl;
  }
};
