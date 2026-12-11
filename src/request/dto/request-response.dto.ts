import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RequestStatus } from '../request.enums';

class RequestUserDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Анна' })
  name!: string;

  @ApiProperty({ example: 'anna@example.com' })
  email!: string;
}

class RequestSkillDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Игра на гитаре' })
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ type: [String], example: [] })
  images!: string[];
}

export class RequestResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ enum: RequestStatus, example: RequestStatus.PENDING })
  status!: RequestStatus;

  @ApiProperty({ example: false })
  isRead!: boolean;

  @ApiProperty({ type: RequestUserDto })
  sender!: RequestUserDto;

  @ApiProperty({ type: RequestUserDto })
  receiver!: RequestUserDto;

  @ApiProperty({ type: RequestSkillDto })
  offeredSkill!: RequestSkillDto;

  @ApiProperty({ type: RequestSkillDto })
  requestedSkill!: RequestSkillDto;
}

export class DeleteRequestResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;
}
