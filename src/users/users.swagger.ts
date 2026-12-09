import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdatePasswordDto } from './dto/update-password.dto';
import {
  UpdatedUserResponseDto,
  UserResponseDto,
  UsersErrorResponseDto,
} from './dto/user-response.dto';

/** Описывает раздел пользователей и общий ответ ошибки. */
export function ApiUsers() {
  return applyDecorators(
    ApiTags('users'),
    ApiInternalServerErrorResponse({
      type: UsersErrorResponseDto,
      description: 'Внутренняя ошибка или ошибка БД',
    }),
  );
}

/** Описывает публичный список пользователей. */
export function ApiGetUsers() {
  return applyDecorators(
    ApiOperation({
      summary: 'Получить список пользователей',
      description:
        'Публичный список, упорядоченный по ID. Пустой список возвращает [].',
    }),
    ApiOkResponse({ type: UserResponseDto, isArray: true }),
  );
}

/** Описывает профиль текущего пользователя. */
export function ApiGetCurrentUser() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Получить свой профиль' }),
    ApiOkResponse({ type: UserResponseDto }),
    ApiUnauthorizedResponse({
      type: UsersErrorResponseDto,
      description: 'Нет или недействителен токен',
    }),
    ApiNotFoundResponse({
      type: UsersErrorResponseDto,
      description: 'Пользователь не найден',
    }),
  );
}

/** Описывает фактический строковый ответ оставшейся заглушки. */
export function ApiGetUserById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Получить пользователя по ID (заглушка)',
      description:
        'Пока возвращает строку, а не профиль. Данные в БД не запрашиваются; значение ID преобразуется в число без проверки.',
    }),
    ApiParam({ name: 'id', type: String, example: '1' }),
    ApiOkResponse({
      content: {
        'text/html': {
          schema: { type: 'string', example: 'This action returns a #1 user' },
        },
      },
    }),
  );
}

/** Описывает изменение профиля текущего пользователя. */
export function ApiUpdateCurrentUser() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Обновить свой профиль',
      description:
        'Все поля необязательны; пустой объект сохраняет профиль без изменений. Ответ содержит email, birthdate и role, без вычисленного age. Пароль и refreshToken не возвращаются.',
    }),
    ApiBody({ type: UpdateUserDto }),
    ApiOkResponse({ type: UpdatedUserResponseDto }),
    ApiBadRequestResponse({
      type: UsersErrorResponseDto,
      description: 'Некорректное тело запроса',
    }),
    ApiUnauthorizedResponse({
      type: UsersErrorResponseDto,
      description: 'Нет или недействителен токен',
    }),
    ApiNotFoundResponse({
      type: UsersErrorResponseDto,
      description: 'Пользователь или город не найден',
    }),
  );
}

/** Описывает смену пароля без тела успешного ответа. */
export function ApiUpdateUserPassword() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Изменить свой пароль' }),
    ApiBody({ type: UpdatePasswordDto }),
    ApiOkResponse({ description: 'Пароль изменён. Тело ответа отсутствует.' }),
    ApiBadRequestResponse({
      type: UsersErrorResponseDto,
      description: 'Некорректное тело запроса или неверный текущий пароль',
    }),
    ApiUnauthorizedResponse({
      type: UsersErrorResponseDto,
      description: 'Нет или недействителен токен',
    }),
    ApiNotFoundResponse({
      type: UsersErrorResponseDto,
      description: 'Пользователь не найден',
    }),
    ApiConflictResponse({
      type: UsersErrorResponseDto,
      description:
        'Пароль уже изменён параллельным запросом; повторите запрос с текущим паролем',
    }),
  );
}
