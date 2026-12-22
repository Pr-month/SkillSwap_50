import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  IsInt,
  IsPositive,
} from 'class-validator';
import { UserGender } from '../../users/users.enums';

export class CreateUserDto {
  @ApiProperty({ example: 'Анна', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'anna@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ minLength: 8, format: 'password' })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ example: 'Учусь готовить и учить готовить' })
  @IsString()
  @IsOptional()
  about?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    example: '2000-01-01',
  })
  @IsDateString()
  @IsOptional()
  birthdate?: string | null;

  // @IsString()
  // @IsOptional()
  // @MaxLength(100)
  // city?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  cityId?: number;

  @ApiPropertyOptional({ enum: UserGender, example: UserGender.FEMALE })
  @IsOptional()
  @IsEnum(UserGender)
  gender?: UserGender;

  @ApiPropertyOptional({ example: '/uploads/avatar.png' })
  @IsString()
  @IsOptional()
  avatar?: string;
}
