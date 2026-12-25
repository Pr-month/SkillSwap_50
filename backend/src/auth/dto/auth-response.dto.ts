import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserGender, UserRole } from '../../users/users.enums';
import { OAuthProvider } from '../oauth.enums';

class CityInAuthUserDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Казань' })
  name!: string;
}

export class AuthUserResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Анна' })
  name!: string;

  @ApiProperty({ example: 'anna@example.com' })
  email!: string;

  @ApiPropertyOptional({ nullable: true })
  about!: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    example: '1990-05-15',
    description: 'Дата рождения в формате YYYY-MM-DD',
  })
  birthdate!: string | null;

  @ApiPropertyOptional({ type: CityInAuthUserDto, nullable: true })
  city!: CityInAuthUserDto | null;

  @ApiPropertyOptional({ enum: UserGender, nullable: true })
  gender!: UserGender | null;

  @ApiPropertyOptional({ nullable: true, example: '/uploads/avatar.png' })
  avatar!: string | null;

  @ApiProperty({ enum: UserRole, example: UserRole.USER })
  role!: UserRole;
}

export class RegisterResponseDto {
  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;

  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;
}

export class RefreshResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;
}

export class LinkOAuthAccountResponseDto {
  @ApiProperty({ example: true })
  linked!: boolean;

  @ApiProperty({ enum: OAuthProvider, example: OAuthProvider.YANDEX })
  provider!: OAuthProvider;
}
