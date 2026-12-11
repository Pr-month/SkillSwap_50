import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserGender } from '../users.enums';

/** Изменяемые поля профиля; правила валидации наследуются от CreateUserDto. */
export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['password', 'email'] as const),
) {
  @ApiPropertyOptional({
    minLength: 1,
    maxLength: 100,
    nullable: true,
    example: 'Алексей',
  })
  name?: string;

  @ApiPropertyOptional({ nullable: true, example: 'Изучаю фотографию' })
  about?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    description:
      'Дата рождения ISO 8601. В текущей реализации строковое значение отклоняется валидацией (400); null допускается.',
  })
  birthdate?: Date;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    nullable: true,
    example: 1,
    description: 'ID существующего города; null удаляет привязку к городу',
  })
  cityId?: number;

  @ApiPropertyOptional({ enum: UserGender, nullable: true })
  gender?: UserGender;

  @ApiPropertyOptional({ nullable: true, example: '/uploads/avatar.jpg' })
  avatar?: string;
}
