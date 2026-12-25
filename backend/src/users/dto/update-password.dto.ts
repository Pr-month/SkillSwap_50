import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** Текущий и новый пароли для смены пароля авторизованного пользователя. */
export class UpdatePasswordDto {
  @ApiProperty({ minLength: 1, writeOnly: true, description: 'Текущий пароль' })
  @IsNotEmpty()
  @IsString()
  currentPassword!: string;

  @ApiProperty({ minLength: 8, writeOnly: true, description: 'Новый пароль' })
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  newPassword!: string;
}
