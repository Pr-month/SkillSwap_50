import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../users/users.enums';

class UserInLoginDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'anna@example.com' })
  email!: string;

  @ApiProperty({ example: 'Анна' })
  name!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.USER })
  role!: UserRole;
}

export class LoginResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ type: UserInLoginDto })
  user!: UserInLoginDto;
}
