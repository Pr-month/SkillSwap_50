import { ConfigType, registerAs } from '@nestjs/config';

const DEFAULT_REDIS_PORT = 6379;
const DEFAULT_QUEUE_NAME = 'email';

export interface QueueRedisOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db: number;
  tls?: { servername: string };
}

export interface QueueConfig {
  /**
   * Очередь выключена по умолчанию, если Redis не настроен.
   * Так приложение запускается без .env и без Redis.
   */
  enabled: boolean;
  name: string;
  connection: QueueRedisOptions;
  attempts: number;
  backoffMs: number;
  concurrency: number;
  removeOnComplete: { age: number; count: number };
  removeOnFail: { age: number; count: number };
}

const parseBoolean = (
  value: string | undefined,
  fallback: boolean,
): boolean => {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  return value.trim().toLowerCase() === 'true';
};

const parseInteger = (
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
};

interface ParsedRedisUrl {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db: number;
  tls?: { servername: string };
}

const parseRedisUrl = (
  value: string | undefined,
): ParsedRedisUrl | undefined => {
  if (!value?.trim()) {
    return undefined;
  }

  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error(
      'REDIS_URL должен быть корректным redis:// или rediss:// URL',
    );
  }

  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new Error('REDIS_URL поддерживает только схемы redis:// и rediss://');
  }

  const dbValue = url.pathname.replace(/^\//, '');
  const db = dbValue ? Number(dbValue) : 0;
  if (!Number.isInteger(db) || db < 0) {
    throw new Error(
      'Номер базы данных в REDIS_URL должен быть неотрицательным целым',
    );
  }

  const port = url.port ? Number(url.port) : DEFAULT_REDIS_PORT;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Порт в REDIS_URL должен быть в диапазоне 1..65535');
  }

  return {
    host: url.hostname || 'localhost',
    port,
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    db,
    ...(url.protocol === 'rediss:'
      ? { tls: { servername: url.hostname || 'localhost' } }
      : {}),
  };
};

/**
 * Настройки BullMQ. Очередь активируется автоматически, если задан
 * REDIS_URL или REDIS_HOST, либо явно через QUEUE_ENABLED=true.
 */
export const queueConfig = registerAs('QUEUE_CONFIG', (): QueueConfig => {
  const redisUrl = parseRedisUrl(process.env.REDIS_URL);
  const host = process.env.REDIS_HOST?.trim() || 'localhost';
  const port = parseInteger(
    process.env.REDIS_PORT,
    DEFAULT_REDIS_PORT,
    1,
    65535,
  );
  const db = parseInteger(process.env.REDIS_DB, 0, 0, 15);
  const hasRedisSettings = Boolean(redisUrl || process.env.REDIS_HOST?.trim());

  return {
    enabled: parseBoolean(process.env.QUEUE_ENABLED, hasRedisSettings),
    name: process.env.EMAIL_QUEUE_NAME?.trim() || DEFAULT_QUEUE_NAME,
    connection: redisUrl ?? {
      host,
      port,
      db,
      ...(process.env.REDIS_USERNAME?.trim()
        ? { username: process.env.REDIS_USERNAME.trim() }
        : {}),
      ...(process.env.REDIS_PASSWORD
        ? { password: process.env.REDIS_PASSWORD }
        : {}),
      ...(parseBoolean(process.env.REDIS_TLS, false)
        ? { tls: { servername: host } }
        : {}),
    },
    attempts: parseInteger(process.env.EMAIL_QUEUE_ATTEMPTS, 3, 1, 10),
    backoffMs: parseInteger(
      process.env.EMAIL_QUEUE_BACKOFF_MS,
      1000,
      100,
      60_000,
    ),
    concurrency: parseInteger(process.env.EMAIL_QUEUE_CONCURRENCY, 1, 1, 10),
    removeOnComplete: { age: 24 * 60 * 60, count: 1000 },
    removeOnFail: { age: 7 * 24 * 60 * 60, count: 5000 },
  };
});

export type TQueueConfig = ConfigType<typeof queueConfig>;
