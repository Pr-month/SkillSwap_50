import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCategories,
  ApiGetCategories,
  ApiCreateCategory,
  ApiUpdateCategory,
  ApiDeleteCategory,
} from './categories.swagger';
import { CategoriesService } from './categories.service';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UserRole } from '../users/users.enums';
import { UpdateCategoryDto } from './dto/update-categories.dto';
import { CategoryResponseDto } from './dto/category-response.dto';

@ApiCategories()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  /** Возвращает публичный список родительских категорий с подкатегориями. */
  @Get()
  @ApiGetCategories()
  findAll(): Promise<CategoryResponseDto[]> {
    return this.categoriesService.findAll();
  }

  @Post()
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiCreateCategory()
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiUpdateCategory()
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiDeleteCategory()
  remove(@Param('id', ParseIntPipe) id: number): Promise<{ id: number }> {
    return this.categoriesService.remove(id);
  }
}
