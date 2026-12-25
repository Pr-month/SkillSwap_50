import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive } from 'class-validator';

export class CreateRequestDto {
  @ApiProperty({
    example: 1,
    minimum: 1,
    description: 'Свой навык, который предлагаете',
  })
  @IsInt()
  @IsPositive()
  offeredSkillId!: number;

  @ApiProperty({
    example: 2,
    minimum: 1,
    description: 'Навык другого пользователя, которому хотите научиться',
  })
  @IsInt()
  @IsPositive()
  requestedSkillId!: number;
}
