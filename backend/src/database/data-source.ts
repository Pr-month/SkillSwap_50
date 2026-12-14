import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { getDatabaseOptions } from '../config/db.config';

/**
 * DataSource для TypeORM CLI (генерация, запуск и откат миграций).
 * synchronize принудительно отключён: схема БД изменяется только миграциями.
 */
export const AppDataSource = new DataSource({
  ...getDatabaseOptions(),
  synchronize: false,
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
});
