import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'IT и программирование', minLength: 1 })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    nullable: true,
    example: 1,
    description:
      'ID существующей родительской категории; без поля создаётся корневая категория',
  })
  @IsInt()
  @IsPositive()
  @IsOptional()
  parentId?: number;
}
