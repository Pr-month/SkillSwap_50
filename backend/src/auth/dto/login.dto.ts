import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'anna@example.com' })
  @Transform(({ value }): unknown =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Некорректный email' })
  email!: string;

  @ApiProperty({ minLength: 8, maxLength: 64, format: 'password' })
  @IsString()
  @MinLength(8)
  @MaxLength(64)
  password!: string;
}
