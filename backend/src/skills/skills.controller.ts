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
import {
  ApiSkills,
  ApiCreateSkill,
  ApiGetSkills,
  ApiGetSkillById,
  ApiGetSimilarUsers,
  ApiUpdateSkill,
  ApiDeleteSkill,
  ApiAddToFavorite,
  ApiRemoveFromFavorite,
} from './skills.swagger';
import { SkillsService } from './skills.service';
import { CreateSkillDto } from './dto/create-skill.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { PaginatedSkillsResponseDto } from './dto/skill-response.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { User } from '../users/entities/user.entity';
import type { AuthRequest } from '../auth/auth.types';

@ApiSkills()
@Controller('skills')
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  @ApiCreateSkill()
  async create(
    @Req() req: AuthRequest,
    @Body() createSkillDto: CreateSkillDto,
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.create(createSkillDto, req.user.sub);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }

  @Get()
  @ApiGetSkills()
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
  @ApiGetSimilarUsers()
  findSimilar(@Param('id', ParseIntPipe) id: number): Promise<User[]> {
    return this.skillsService.findSimilarUsers(id);
  }

  @Get(':id')
  @ApiGetSkillById()
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.findOne(id);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard)
  @ApiUpdateSkill()
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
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
  @ApiDeleteSkill()
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ): Promise<{ id: number }> {
    return this.skillsService.remove(id, req.user.sub);
  }

  @Post(':id/favorite')
  @UseGuards(AccessTokenGuard)
  @ApiAddToFavorite()
  async addToFavorite(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.addToFavorite(id, req.user.sub);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }

  @Delete(':id/favorite')
  @UseGuards(AccessTokenGuard)
  @ApiRemoveFromFavorite()
  async removeFromFavorite(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ): Promise<PaginatedSkillsResponseDto> {
    const skill = await this.skillsService.removeFromFavorite(id, req.user.sub);
    return { skills: [skill], total: 1, offset: 0, limit: 1 };
  }
}
