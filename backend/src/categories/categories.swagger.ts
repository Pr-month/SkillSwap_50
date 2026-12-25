import { applyDecorators } from '@nestjs/common';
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
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-categories.dto';
import {
  CategoryResponseDto,
  CategoryItemDto,
  CreatedCategoryResponseDto,
  DeleteCategoryResponseDto,
  CategoryErrorResponseDto,
} from './dto/category-response.dto';

/** Описывает раздел категорий и общий ответ ошибки. */
export function ApiCategories() {
  return applyDecorators(
    ApiTags('categories'),
    ApiInternalServerErrorResponse({
      type: CategoryErrorResponseDto,
      description: 'Внутренняя ошибка или ошибка БД',
    }),
  );
}

/** Описывает получение категорий с подкатегориями. */
export function ApiGetCategories() {
  return applyDecorators(
    ApiOperation({
      summary: 'Получить категории с подкатегориями',
      description:
        'Публичный список корневых категорий и непосредственных детей, упорядоченных по ID. Пустой справочник возвращает [].',
    }),
    ApiOkResponse({ type: CategoryResponseDto, isArray: true }),
  );
}

/** Описывает создание категории администратором. */
export function ApiCreateCategory() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Создать категорию',
      description:
        'Доступно только администратору. Без parentId создаётся корневая категория.',
    }),
    ApiBody({ type: CreateCategoryDto }),
    ApiCreatedResponse({ type: CreatedCategoryResponseDto }),
    ApiBadRequestResponse({
      type: CategoryErrorResponseDto,
      description: 'Некорректное тело запроса',
    }),
    ApiUnauthorizedResponse({
      type: CategoryErrorResponseDto,
      description: 'Нет или недействителен токен',
    }),
    ApiForbiddenResponse({
      type: CategoryErrorResponseDto,
      description: 'Доступно только администратору',
    }),
    ApiNotFoundResponse({
      type: CategoryErrorResponseDto,
      description: 'Родительская категория не найдена',
    }),
  );
}

/** Описывает обновление категории администратором. */
export function ApiUpdateCategory() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Обновить название категории',
      description:
        'Доступно только администратору. Родителя менять нельзя; пустой объект сохраняет запись без изменений.',
    }),
    ApiParam({ name: 'id', type: 'integer', example: 1 }),
    ApiBody({ type: UpdateCategoryDto }),
    ApiOkResponse({ type: CategoryItemDto }),
    ApiBadRequestResponse({
      type: CategoryErrorResponseDto,
      description: 'Некорректное тело запроса или нецелочисленный ID',
    }),
    ApiUnauthorizedResponse({
      type: CategoryErrorResponseDto,
      description: 'Нет или недействителен токен',
    }),
    ApiForbiddenResponse({
      type: CategoryErrorResponseDto,
      description: 'Доступно только администратору',
    }),
    ApiNotFoundResponse({
      type: CategoryErrorResponseDto,
      description: 'Категория не найдена',
    }),
  );
}

/** Описывает удаление категории администратором. */
export function ApiDeleteCategory() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Удалить категорию',
      description:
        'Доступно только администратору. Нельзя удалить категорию с подкатегориями или навыками.',
    }),
    ApiParam({ name: 'id', type: 'integer', example: 1 }),
    ApiOkResponse({ type: DeleteCategoryResponseDto }),
    ApiBadRequestResponse({
      type: CategoryErrorResponseDto,
      description: 'Нецелочисленный ID',
    }),
    ApiUnauthorizedResponse({
      type: CategoryErrorResponseDto,
      description: 'Нет или недействителен токен',
    }),
    ApiForbiddenResponse({
      type: CategoryErrorResponseDto,
      description: 'Доступно только администратору',
    }),
    ApiNotFoundResponse({
      type: CategoryErrorResponseDto,
      description: 'Категория не найдена',
    }),
    ApiConflictResponse({
      type: CategoryErrorResponseDto,
      description: 'Категория содержит подкатегории или навыки',
    }),
  );
}
