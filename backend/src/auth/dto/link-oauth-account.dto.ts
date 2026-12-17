import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LinkOAuthAccountDto {
  @ApiProperty({
    description:
      'Токен привязки из query-параметра linkToken после OAuth callback',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  linkToken!: string;
}
