import { ApiProperty } from '@nestjs/swagger';
import { UserGender, UserRole } from '../users.enums';

/** Город в ответе пользователя без обратной связи users. */
export class UserCityResponseDto {
  @ApiProperty({ type: 'integer', example: 1 })
  id!: number;

  @ApiProperty({ example: 'Москва' })
  name!: string;
}

/** Общие поля профиля, возвращаемые GET и PATCH. */
export class UserProfileFieldsDto {
  @ApiProperty({ type: 'integer', example: 1 })
  id!: number;

  @ApiProperty({ maxLength: 100, example: 'Алексей' })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  about!: string | null;

  @ApiProperty({ type: UserCityResponseDto, nullable: true })
  city!: UserCityResponseDto | null;

  @ApiProperty({ enum: UserGender, nullable: true })
  gender!: UserGender | null;

  @ApiProperty({ type: String, nullable: true, example: '/uploads/avatar.jpg' })
  avatar!: string | null;
}

/** Публичный профиль из GET /users и GET /users/me. */
export class UserResponseDto extends UserProfileFieldsDto {
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Возраст в полных годах или null, если его нельзя вычислить',
    example: 26,
  })
  age!: number | null;
}

/** Ответ PATCH /users/me после сериализации сущности User. */
export class UpdatedUserResponseDto extends UserProfileFieldsDto {
  @ApiProperty({ format: 'email', example: 'user@example.com' })
  email!: string;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    example: '1990-05-15',
    description: 'Дата рождения в формате YYYY-MM-DD',
  })
  birthdate!: string | null;

  @ApiProperty({ enum: UserRole })
  role!: UserRole;
}

/** Формат ошибок глобального AllExceptionsFilter. */
export class UsersErrorResponseDto {
  @ApiProperty({ type: 'integer', example: 400 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message!: string | string[];

  @ApiProperty({ type: String, format: 'date-time' })
  timestamp!: string;

  @ApiProperty({ example: '/users/me' })
  path!: string;
}
