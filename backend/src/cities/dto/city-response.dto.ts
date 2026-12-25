import { ApiProperty } from '@nestjs/swagger';

export class CityResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Казань', maxLength: 100 })
  name!: string;
}

export class DeleteCityResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;
}
