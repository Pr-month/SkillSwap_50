import './setup-e2e';
import 'reflect-metadata';
import { resolve } from 'node:path';
import { isEmail } from 'class-validator';
import { DataSource } from 'typeorm';
import { dbConfig } from '../src/config/db.config';
import { seedAdmin } from '../src/database/seeds/admin.seed';
import { seedUsers, Users } from '../src/database/seeds/users.seed';
import { seedCategories } from '../src/database/seeds/categories.seed';
import { readCityNames, seedCities } from '../src/database/seeds/cities.seed';

/** Очищает отдельную тестовую БД и запускает готовые сиды один раз перед E2E. */
export default async function setupDatabase(): Promise<void> {
  const email = process.env.ADMIN_EMAIL ?? '';
  const adminPassword = process.env.ADMIN_PASSWORD ?? '';
  const usersPassword = process.env.SEED_USERS_PASSWORD ?? '';
  const validPassword = (value: string) =>
    value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72;
  if (
    process.env.NODE_ENV !== 'test' ||
    !process.env.DB_NAME ||
    (process.env.DB_NAME !== 'test' && !process.env.DB_NAME.endsWith('_test'))
  ) {
    throw new Error('Очистка разрешена только для тестовой БД.');
  }
  if (
    !isEmail(email) ||
    email.length > 255 ||
    Users.some((user) => user.email === email) ||
    !validPassword(adminPassword) ||
    !validPassword(usersPassword)
  ) {
    throw new Error(
      'Проверьте ADMIN_EMAIL, ADMIN_PASSWORD и SEED_USERS_PASSWORD в тестовом окружении.',
    );
  }
  // Команда запускается из backend/, поэтому путь не зависит от режима загрузки Jest.
  const citiesPath = resolve(
    process.cwd(),
    'src/database/data/russian-cities.json',
  );
  readCityNames(citiesPath);
  const dataSource = new DataSource({
    ...dbConfig(),
    synchronize: false,
    logging: false,
  });

  try {
    await dataSource.initialize();
    const [target] = await dataSource.query<{ name: string }[]>(
      'SELECT current_database() AS name',
    );
    if (target.name !== process.env.DB_NAME) {
      throw new Error('Подключение не соответствует тестовой БД.');
    }
    if (process.env.DB_SYNCHRONIZE === 'true') await dataSource.synchronize();

    const tables = [
      ...new Set(
        dataSource.entityMetadatas.map(
          (metadata) =>
            `${dataSource.driver.escape(metadata.schema ?? 'public')}.${dataSource.driver.escape(metadata.tableName)}`,
        ),
      ),
    ];
    if (tables.length > 0) {
      await dataSource.query(
        `TRUNCATE TABLE ${tables.join(', ')} RESTART IDENTITY CASCADE`,
      );
    }
    await seedCategories(dataSource);
    await seedCities(dataSource, citiesPath);
    await seedAdmin(dataSource, email, adminPassword);
    await seedUsers(dataSource, usersPassword);
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}
