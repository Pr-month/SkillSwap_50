import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Загружает отдельное E2E-окружение до импорта приложения, без отката к рабочей БД.
 * Команда запускается из backend/, поэтому путь не зависит от режима загрузки Jest.
 */
const envPath = resolve(process.cwd(), '.env.test.local');
let settings: NodeJS.Dict<string>;
try {
  settings = parseEnv(readFileSync(envPath, 'utf8'));
} catch {
  throw new Error(
    'Создайте .env.test.local по образцу .env.test.local.example.',
  );
}

for (const key of ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']) {
  if (!settings[key]?.trim()) {
    throw new Error(`Укажите ${key} в .env.test.local.`);
  }
}
if (settings.DB_NAME !== 'test' && !settings.DB_NAME?.endsWith('_test')) {
  throw new Error('E2E требует DB_NAME=test или имя с суффиксом _test.');
}
const port = Number(settings.DB_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Укажите корректный DB_PORT в .env.test.local.');
}

Object.assign(process.env, settings, {
  NODE_ENV: 'test',
  DB_SYNCHRONIZE: settings.DB_SYNCHRONIZE ?? 'false',
  DB_LOGGING: settings.DB_LOGGING ?? 'false',
});
