import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  DeleteRequestResponseDto,
  RequestResponseDto,
} from './dto/request-response.dto';

export function ApiCreateRequest() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Отправить заявку на обмен' }),
    ApiCreatedResponse({ type: RequestResponseDto }),
    ApiBadRequestResponse({
      description: 'Навыки совпадают или заявка отправлена самому себе',
    }),
    ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' }),
    ApiForbiddenResponse({ description: 'Можно предлагать только свой навык' }),
    ApiNotFoundResponse({ description: 'Навык не найден' }),
  );
}

export function ApiFindAllRequests() {
  return applyDecorators(
    ApiOperation({ summary: 'Получить все заявки' }),
    ApiOkResponse({ schema: { type: 'string' } }),
  );
}

export function ApiIncomingRequests() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Входящие заявки' }),
    ApiOkResponse({ type: RequestResponseDto, isArray: true }),
    ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' }),
  );
}

export function ApiOutgoingRequests() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Исходящие заявки' }),
    ApiOkResponse({ type: RequestResponseDto, isArray: true }),
    ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' }),
  );
}

export function ApiFindRequest() {
  return applyDecorators(
    ApiOperation({ summary: 'Получить заявку по id' }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({ schema: { type: 'string' } }),
  );
}

export function ApiUpdateRequest() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Принять или отклонить входящую заявку' }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({ type: RequestResponseDto }),
    ApiBadRequestResponse({
      description: 'Менять можно только заявку в статусе pending',
    }),
    ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' }),
    ApiForbiddenResponse({
      description: 'Можно менять только входящие заявки',
    }),
    ApiNotFoundResponse({ description: 'Заявка не найдена' }),
  );
}

export function ApiRemoveRequest() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Удалить заявку' }),
    ApiParam({ name: 'id', type: Number, example: 1 }),
    ApiOkResponse({ type: DeleteRequestResponseDto }),
    ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' }),
    ApiForbiddenResponse({
      description:
        'Удалять можно свою исходящую заявку или любую, если вы админ',
    }),
    ApiNotFoundResponse({ description: 'Заявка не найдена' }),
  );
}
