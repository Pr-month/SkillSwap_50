import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { RequestStatus } from '../request.enums';

export class UpdateRequestDto {
  @ApiProperty({
    enum: [RequestStatus.ACCEPTED, RequestStatus.REJECTED],
    example: RequestStatus.ACCEPTED,
    description: 'Принять или отклонить входящую заявку',
  })
  @IsIn([RequestStatus.ACCEPTED, RequestStatus.REJECTED], {
    message: 'status must be either "accepted" or "rejected"',
  })
  status!: RequestStatus;
}
