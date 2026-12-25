import {
  Controller,
  Get,
  Body,
  ParseIntPipe,
  Patch,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { AccessTokenGuard } from '../auth/access-token.guard';
import type { AuthRequest } from '../auth/auth.types';
import { UpdatePasswordDto } from './dto/update-password.dto';
import {
  ApiUsers,
  ApiGetUsers,
  ApiGetCurrentUser,
  ApiGetUserById,
  ApiUpdateCurrentUser,
  ApiUpdateUserPassword,
} from './users.swagger';

@ApiUsers()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiGetUsers()
  findAll() {
    return this.usersService.findAll();
  }

  @Get('me')
  @UseGuards(AccessTokenGuard)
  @ApiGetCurrentUser()
  findMe(@Req() req: AuthRequest) {
    return this.usersService.findMe(req.user.sub);
  }

  @Get(':id')
  @ApiGetUserById()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @UseGuards(AccessTokenGuard)
  @Patch('me')
  @ApiUpdateCurrentUser()
  update(@Req() req: AuthRequest, @Body() updateUserDto: UpdateUserDto) {
    return this.usersService.update(req.user.sub, updateUserDto);
  }

  @UseGuards(AccessTokenGuard)
  @Patch('me/password')
  @ApiUpdateUserPassword()
  updatePassword(
    @Req() req: AuthRequest,
    @Body() updatePasswordDto: UpdatePasswordDto,
  ) {
    return this.usersService.updatePassword(req.user.sub, updatePasswordDto);
  }
}
