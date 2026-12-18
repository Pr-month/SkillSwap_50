import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveBackendFileUrl } from '../backendFile';

describe('resolveBackendFileUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('оставляет путь /uploads/... относительным, чтобы его проксировал Vite', () => {
    vi.stubEnv('VITE_SKILLSWAP_API_URL', '/api');

    expect(resolveBackendFileUrl('/uploads/avatar.png')).toBe('/uploads/avatar.png');
  });

  it('добавляет путь без ведущего слэша к корню фронтенда', () => {
    vi.stubEnv('VITE_SKILLSWAP_API_URL', '/api');

    expect(resolveBackendFileUrl('uploads/skill.webp')).toBe('/uploads/skill.webp');
  });

  it('добавляет origin бэкенда, если API задан абсолютным URL', () => {
    vi.stubEnv('VITE_SKILLSWAP_API_URL', 'https://api.example.com/api/');

    expect(resolveBackendFileUrl('/uploads/skill.jpg')).toBe(
      'https://api.example.com/uploads/skill.jpg',
    );
  });

  it('не меняет готовые и встроенные URL', () => {
    vi.stubEnv('VITE_SKILLSWAP_API_URL', 'https://api.example.com/api');

    expect(resolveBackendFileUrl('https://cdn.example.com/avatar.png')).toBe(
      'https://cdn.example.com/avatar.png',
    );
    expect(resolveBackendFileUrl('//cdn.example.com/avatar.png')).toBe(
      '//cdn.example.com/avatar.png',
    );
    expect(resolveBackendFileUrl('data:image/png;base64,aGVsbG8=')).toBe(
      'data:image/png;base64,aGVsbG8=',
    );
    expect(resolveBackendFileUrl('blob:http://localhost:8080/123')).toBe(
      'blob:http://localhost:8080/123',
    );
  });

  it('не трогает статику фронтенда и пустые значения', () => {
    vi.stubEnv('VITE_SKILLSWAP_API_URL', 'https://api.example.com/api');

    expect(resolveBackendFileUrl('/placeholder.jpg')).toBe('/placeholder.jpg');
    expect(resolveBackendFileUrl('')).toBe('');
    expect(resolveBackendFileUrl(undefined)).toBe('');
    expect(resolveBackendFileUrl(null)).toBe('');
  });
});
