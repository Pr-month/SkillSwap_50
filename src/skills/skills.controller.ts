import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { SkillsService } from './skills.service';
import { CreateSkillDto } from './dto/create-skill.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { PaginatedSkillsResponseDto } from './dto/skill-response.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { JwtPayload } from '../auth/auth.types';
import { User } from '../users/entities/user.entity';

@Controller('skills')
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  async create(
    @Req() req: Request & { user: JwtPayload },
    @Body() createSkillDto: CreateSkillDto,
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.create(createSkillDto, req.user.sub);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }

  @Get()
  async findAll(
    @Query() paginationQuery: PaginationQueryDto,
  ): Promise<PaginatedSkillsResponseDto> {
    const { skills, total } = await this.skillsService.findAll(paginationQuery);
    return {
      skills,
      total,
      offset: paginationQuery.offset ?? 0,
      limit: paginationQuery.limit ?? 10,
    };
  }

  @Get(':id/similar')
  findSimilar(@Param('id', ParseIntPipe) id: number): Promise<User[]> {
    return this.skillsService.findSimilarUsers(id);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.findOne(id);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard)
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request & { user: JwtPayload },
    @Body() updateSkillDto: UpdateSkillDto,
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.update(
      id,
      req.user.sub,
      updateSkillDto,
    );
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard)
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request & { user: JwtPayload },
  ): Promise<{ id: number }> {
    return this.skillsService.remove(id, req.user.sub);
  }

  @Post(':id/favorite')
  @UseGuards(AccessTokenGuard)
  async addToFavorite(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request & { user: JwtPayload },
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.addToFavorite(id, req.user.sub);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }

  @Delete(':id/favorite')
  @UseGuards(AccessTokenGuard)
  async removeFromFavorite(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request & { user: JwtPayload },
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.removeFromFavorite(id, req.user.sub);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }
}
