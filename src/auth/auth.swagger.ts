import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { LoginResponseDto } from './dto/login-response.dto';
import {
  RefreshResponseDto,
  RegisterResponseDto,
} from './dto/auth-response.dto';

export function ApiRegister() {
  return applyDecorators(
    ApiOperation({ summary: 'Регистрация' }),
    ApiCreatedResponse({ type: RegisterResponseDto }),
    ApiBadRequestResponse({ description: 'Ошибка валидации' }),
    ApiConflictResponse({
      description: 'Пользователь с таким email уже существует',
    }),
    ApiNotFoundResponse({ description: 'Город не найден' }),
  );
}

export function ApiLogin() {
  return applyDecorators(
    ApiOperation({ summary: 'Вход' }),
    ApiOkResponse({ type: LoginResponseDto }),
    ApiBadRequestResponse({ description: 'Ошибка валидации' }),
    ApiUnauthorizedResponse({ description: 'Неверный email или пароль' }),
  );
}

export function ApiLogout() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Выход' }),
    ApiCreatedResponse({ description: 'Сессия завершена' }),
    ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' }),
  );
}

export function ApiRefresh() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Обновить токены' }),
    ApiBody({
      required: false,
      schema: {
        type: 'object',
        properties: {
          refreshToken: {
            type: 'string',
            description:
              'Можно передать в теле, если токен не стоит в заголовке Authorization',
          },
        },
      },
    }),
    ApiOkResponse({ type: RefreshResponseDto }),
    ApiUnauthorizedResponse({
      description: 'Refresh token не передан или недействителен',
    }),
  );
}
