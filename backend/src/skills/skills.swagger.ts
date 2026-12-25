import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';
import { PaginatedSkillsResponseDto } from './dto/skill-response.dto';
import { User } from '../users/entities/user.entity';

/** Описывает раздел навыков и общий ответ ошибки. */
export function ApiSkills() {
  return applyDecorators(
    ApiTags('skills'),
    ApiInternalServerErrorResponse({
      description: 'Внутренняя ошибка или ошибка БД',
    }),
  );
}

/** Описывает создание нового навыка. */
export function ApiCreateSkill() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Создать новый навык',
      description:
        'Создание навыка требует авторизации. Возвращает созданный навык.',
    }),
    ApiBody({ type: CreateSkillDto }),
    ApiCreatedResponse({ type: PaginatedSkillsResponseDto }),
    ApiBadRequestResponse({
      description: 'Некорректное тело запроса',
    }),
    ApiUnauthorizedResponse({
      description: 'Нет или недействителен токен',
    }),
  );
}

/** Описывает получение списка навыков с пагинацией. */
export function ApiGetSkills() {
  return applyDecorators(
    ApiOperation({
      summary: 'Получить список всех навыков с пагинацией',
      description:
        'Публичный endpoint. Поддерживает пагинацию и сортировку по полям: id, name, title, description.',
    }),
    ApiQuery({
      name: 'offset',
      required: false,
      type: Number,
      description: 'Количество пропускаемых элементов',
      example: 0,
    }),
    ApiQuery({
      name: 'limit',
      required: false,
      type: Number,
      description: 'Максимальное количество элементов (1-100)',
      example: 10,
    }),
    ApiQuery({
      name: 'sortBy',
      required: false,
      type: String,
      description: 'Поле для сортировки',
      enum: ['id', 'name', 'title', 'description'],
      example: 'id',
    }),
    ApiQuery({
      name: 'order',
      required: false,
      type: String,
      description: 'Порядок сортировки',
      enum: ['ASC', 'DESC'],
      example: 'ASC',
    }),
    ApiOkResponse({ type: PaginatedSkillsResponseDto }),
  );
}

/** Описывает получение навыка по ID. */
export function ApiGetSkillById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Получить навык по ID',
      description: 'Возвращает навык с указанным ID.',
    }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({ type: PaginatedSkillsResponseDto }),
    ApiNotFoundResponse({
      description: 'Навык не найден',
    }),
  );
}

/** Описывает получение похожих пользователей по навыку. */
export function ApiGetSimilarUsers() {
  return applyDecorators(
    ApiOperation({
      summary: 'Найти похожих пользователей по навыку',
      description: 'Возвращает список пользователей с похожими навыками.',
    }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({ type: User, isArray: true }),
    ApiBadRequestResponse({
      description: 'Некорректный ID навыка',
    }),
  );
}

/** Описывает обновление навыка. */
export function ApiUpdateSkill() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Обновить навык по ID',
      description:
        'Обновление навыка требует авторизации. Можно обновить только свои навыки.',
    }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiBody({ type: UpdateSkillDto }),
    ApiOkResponse({ type: PaginatedSkillsResponseDto }),
    ApiBadRequestResponse({
      description: 'Некорректное тело запроса',
    }),
    ApiUnauthorizedResponse({
      description: 'Нет или недействителен токен',
    }),
    ApiNotFoundResponse({
      description: 'Навык не найден',
    }),
  );
}

/** Описывает удаление навыка. */
export function ApiDeleteSkill() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Удалить навык по ID',
      description:
        'Удаление навыка требует авторизации. Можно удалить только свои навыки.',
    }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({
      description: 'Навык успешно удален',
      schema: { type: 'object', properties: { id: { type: 'number' } } },
    }),
    ApiUnauthorizedResponse({
      description: 'Нет или недействителен токен',
    }),
    ApiNotFoundResponse({
      description: 'Навык не найден',
    }),
  );
}

/** Описывает добавление навыка в избранное. */
export function ApiAddToFavorite() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Добавить навык в избранное',
      description: 'Добавление в избранное требует авторизации.',
    }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({ type: PaginatedSkillsResponseDto }),
    ApiUnauthorizedResponse({
      description: 'Нет или недействителен токен',
    }),
    ApiNotFoundResponse({
      description: 'Навык не найден',
    }),
  );
}

/** Описывает удаление навыка из избранного. */
export function ApiRemoveFromFavorite() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Удалить навык из избранного',
      description: 'Удаление из избранного требует авторизации.',
    }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({ type: PaginatedSkillsResponseDto }),
    ApiUnauthorizedResponse({
      description: 'Нет или недействителен токен',
    }),
    ApiNotFoundResponse({
      description: 'Навык не найден',
    }),
  );
}
