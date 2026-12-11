import { registerAs, ConfigType } from '@nestjs/config';
import { DataSourceOptions } from 'typeorm';

/**
 * Параметры подключения к PostgreSQL, общие для приложения, сидов и TypeORM CLI.
 * Значения читаются из переменных окружения с безопасными значениями по умолчанию.
 */
export const getDatabaseOptions = (): DataSourceOptions => ({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  username: process.env.DB_USER || 'skillswap_app',
  password: process.env.DB_PASSWORD || 'skillswap',
  database: process.env.DB_NAME || 'skillswap',
  synchronize:
    process.env.NODE_ENV !== 'production' &&
    process.env.DB_SYNCHRONIZE === 'true',
  logging: process.env.DB_LOGGING === 'true',
  migrations: [__dirname + '/../database/migrations/*{.ts,.js}'],
  entities: [__dirname + '/../**/*.entity.{ts,js}'],
});

export const dbConfig = registerAs('DB_CONFIG', getDatabaseOptions);

export type TDbConfig = ConfigType<typeof dbConfig>;
