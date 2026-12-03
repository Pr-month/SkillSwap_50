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
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UserRole } from '../users/users.enums';
import { UpdateCategoryDto } from './dto/update-categories.dto';
import {
  CategoryResponseDto,
  CategoryItemDto,
  CreatedCategoryResponseDto,
  DeleteCategoryResponseDto,
  CategoryErrorResponseDto,
} from './dto/category-response.dto';

@ApiTags('categories')
@ApiInternalServerErrorResponse({
  type: CategoryErrorResponseDto,
  description: 'Внутренняя ошибка или ошибка БД',
})
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  /** Возвращает публичный список родительских категорий с подкатегориями. */
  @Get()
  @ApiOperation({
    summary: 'Получить категории с подкатегориями',
    description:
      'Публичный список корневых категорий и непосредственных детей, упорядоченных по ID. Пустой справочник возвращает [].',
  })
  @ApiOkResponse({ type: CategoryResponseDto, isArray: true })
  findAll(): Promise<CategoryResponseDto[]> {
    return this.categoriesService.findAll();
  }

  @Post()
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Создать категорию',
    description:
      'Доступно только администратору. Без parentId создаётся корневая категория.',
  })
  @ApiBody({ type: CreateCategoryDto })
  @ApiCreatedResponse({ type: CreatedCategoryResponseDto })
  @ApiBadRequestResponse({
    type: CategoryErrorResponseDto,
    description: 'Некорректное тело запроса',
  })
  @ApiUnauthorizedResponse({
    type: CategoryErrorResponseDto,
    description: 'Нет или недействителен токен',
  })
  @ApiForbiddenResponse({
    type: CategoryErrorResponseDto,
    description: 'Доступно только администратору',
  })
  @ApiNotFoundResponse({
    type: CategoryErrorResponseDto,
    description: 'Родительская категория не найдена',
  })
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Обновить название категории',
    description:
      'Доступно только администратору. Родителя менять нельзя; пустой объект сохраняет запись без изменений.',
  })
  @ApiParam({ name: 'id', type: 'integer', example: 1 })
  @ApiBody({ type: UpdateCategoryDto })
  @ApiOkResponse({ type: CategoryItemDto })
  @ApiBadRequestResponse({
    type: CategoryErrorResponseDto,
    description: 'Некорректное тело запроса или нецелочисленный ID',
  })
  @ApiUnauthorizedResponse({
    type: CategoryErrorResponseDto,
    description: 'Нет или недействителен токен',
  })
  @ApiForbiddenResponse({
    type: CategoryErrorResponseDto,
    description: 'Доступно только администратору',
  })
  @ApiNotFoundResponse({
    type: CategoryErrorResponseDto,
    description: 'Категория не найдена',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Удалить категорию',
    description:
      'Доступно только администратору. Нельзя удалить категорию с подкатегориями или навыками.',
  })
  @ApiParam({ name: 'id', type: 'integer', example: 1 })
  @ApiOkResponse({ type: DeleteCategoryResponseDto })
  @ApiBadRequestResponse({
    type: CategoryErrorResponseDto,
    description: 'Нецелочисленный ID',
  })
  @ApiUnauthorizedResponse({
    type: CategoryErrorResponseDto,
    description: 'Нет или недействителен токен',
  })
  @ApiForbiddenResponse({
    type: CategoryErrorResponseDto,
    description: 'Доступно только администратору',
  })
  @ApiNotFoundResponse({
    type: CategoryErrorResponseDto,
    description: 'Категория не найдена',
  })
  @ApiConflictResponse({
    type: CategoryErrorResponseDto,
    description: 'Категория содержит подкатегории или навыки',
  })
  remove(@Param('id', ParseIntPipe) id: number): Promise<{ id: number }> {
    return this.categoriesService.remove(id);
  }
}
