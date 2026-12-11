import { ApiProperty } from '@nestjs/swagger';

export class UploadFileResponseDto {
  @ApiProperty({ example: '/uploads/2f1c8e4a-6b7d-4e1a-9c3d-8a1b2c3d4e5f.jpg' })
  url!: string;
}
