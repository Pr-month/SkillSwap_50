import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class FindCitiesQueryDto {
  @ApiPropertyOptional({
    description: 'Поиск по части названия',
    maxLength: 100,
    example: 'Каз',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
