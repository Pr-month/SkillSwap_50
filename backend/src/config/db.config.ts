import { registerAs, ConfigType } from '@nestjs/config';
import { resolve } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { OAuthAccount } from '../auth/entities/oauth-account.entity';
import { Category } from '../categories/entities/category.entity';
import { City } from '../cities/entities/city.entity';
import { Request } from '../request/entities/request.entity';
import { Skill } from '../skills/entities/skill.entity';
import { User } from '../users/entities/user.entity';

// В E2E Jest исходники выполняются как ESM, где __dirname недоступен.
const configDirectory =
  typeof __dirname === 'undefined'
    ? resolve(process.cwd(), 'src/config')
    : __dirname;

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
  // E2E создают схему через synchronize, поэтому TS-миграции не подгружаются.
  migrations:
    process.env.NODE_ENV === 'test'
      ? []
      : [configDirectory + '/../database/migrations/*{.ts,.js}'],
  entities: [User, City, Skill, Category, Request, OAuthAccount],
});

export const dbConfig = registerAs('DB_CONFIG', getDatabaseOptions);

export type TDbConfig = ConfigType<typeof dbConfig>;
