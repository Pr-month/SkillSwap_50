import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UploadFileResponseDto } from './dto/upload-file-response.dto';

export function ApiUploadFile() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Загрузить изображение' }),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        required: ['file'],
        properties: {
          file: {
            type: 'string',
            format: 'binary',
            description: 'Изображение jpeg, png, gif или webp, не больше 2 МБ',
          },
        },
      },
    }),
    ApiCreatedResponse({ type: UploadFileResponseDto }),
    ApiBadRequestResponse({
      description:
        'Файл не передан или это не изображение jpeg, png, gif, webp',
    }),
    ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' }),
    ApiPayloadTooLargeResponse({
      description: 'Размер файла превышает допустимый лимит',
    }),
  );
}
