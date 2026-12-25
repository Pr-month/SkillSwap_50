import { queueConfig } from './queue.config';

const MANAGED_KEYS = [
  'QUEUE_ENABLED',
  'REDIS_URL',
  'REDIS_HOST',
  'REDIS_PORT',
  'REDIS_USERNAME',
  'REDIS_PASSWORD',
  'REDIS_DB',
  'REDIS_TLS',
  'EMAIL_QUEUE_NAME',
  'EMAIL_QUEUE_ATTEMPTS',
  'EMAIL_QUEUE_BACKOFF_MS',
  'EMAIL_QUEUE_CONCURRENCY',
] as const;

describe('queueConfig', () => {
  const original = new Map<string, string | undefined>();

  beforeAll(() => {
    for (const key of MANAGED_KEYS) {
      original.set(key, process.env[key]);
    }
  });

  beforeEach(() => {
    for (const key of MANAGED_KEYS) {
      delete process.env[key];
    }
  });

  afterAll(() => {
    for (const key of MANAGED_KEYS) {
      const value = original.get(key);
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('выключена и использует безопасные значения по умолчанию без Redis', () => {
    const config = queueConfig();

    expect(config.enabled).toBe(false);
    expect(config.name).toBe('email');
    expect(config.connection).toEqual({
      host: 'localhost',
      port: 6379,
      db: 0,
    });
    expect(config.attempts).toBe(3);
    expect(config.backoffMs).toBe(1000);
    expect(config.concurrency).toBe(1);
  });

  it('включается автоматически, если задан REDIS_HOST', () => {
    process.env.REDIS_HOST = 'redis.internal';
    process.env.REDIS_PORT = '6380';
    process.env.REDIS_DB = '2';
    process.env.REDIS_PASSWORD = 'secret';

    const config = queueConfig();

    expect(config.enabled).toBe(true);
    expect(config.connection).toEqual({
      host: 'redis.internal',
      port: 6380,
      db: 2,
      password: 'secret',
    });
  });

  it('явный QUEUE_ENABLED=false отключает очередь', () => {
    process.env.REDIS_HOST = 'redis.internal';
    process.env.QUEUE_ENABLED = 'false';

    expect(queueConfig().enabled).toBe(false);
  });

  it('разбирает REDIS_URL с паролем, базой и TLS', () => {
    process.env.REDIS_URL = 'rediss://worker:p%40ss@redis.example.com:6380/4';

    const config = queueConfig();

    expect(config.enabled).toBe(true);
    expect(config.connection).toEqual({
      host: 'redis.example.com',
      port: 6380,
      username: 'worker',
      password: 'p@ss',
      db: 4,
      tls: { servername: 'redis.example.com' },
    });
  });

  it('отклоняет некорректный REDIS_URL', () => {
    process.env.REDIS_URL = 'http://redis.example.com';

    expect(() => queueConfig()).toThrow('REDIS_URL');
  });

  it('применяет числовые настройки и отбрасывает выход за диапазон', () => {
    process.env.EMAIL_QUEUE_NAME = ' critical-emails ';
    process.env.EMAIL_QUEUE_ATTEMPTS = '5';
    process.env.EMAIL_QUEUE_BACKOFF_MS = '2500';
    process.env.EMAIL_QUEUE_CONCURRENCY = '4';

    const config = queueConfig();

    expect(config.name).toBe('critical-emails');
    expect(config.attempts).toBe(5);
    expect(config.backoffMs).toBe(2500);
    expect(config.concurrency).toBe(4);

    process.env.EMAIL_QUEUE_ATTEMPTS = '0';
    process.env.EMAIL_QUEUE_CONCURRENCY = '100';

    const fallback = queueConfig();
    expect(fallback.attempts).toBe(3);
    expect(fallback.concurrency).toBe(1);
  });
});
