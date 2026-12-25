import 'reflect-metadata';
import 'dotenv/config';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { getDatabaseOptions } from '../config/db.config';

// В E2E Jest исходники выполняются как ESM, где __dirname недоступен.
const databaseDirectory =
  typeof __dirname === 'undefined'
    ? resolve(process.cwd(), 'src/database')
    : __dirname;

/**
 * DataSource для TypeORM CLI (генерация, запуск и откат миграций).
 * synchronize принудительно отключён: схема БД изменяется только миграциями.
 */
export const AppDataSource = new DataSource({
  ...getDatabaseOptions(),
  synchronize: false,
  migrations: [databaseDirectory + '/migrations/*{.ts,.js}'],
});
