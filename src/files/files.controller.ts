import {
  Controller,
  FileTypeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Express } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { UploadFileResponseDto } from './dto/upload-file-response.dto';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

@ApiTags('files')
@Controller('files')
export class FilesController {
  @Post('upload')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Загрузить изображение' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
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
  })
  @ApiCreatedResponse({ type: UploadFileResponseDto })
  @ApiBadRequestResponse({
    description: 'Файл не передан или это не изображение jpeg, png, gif, webp',
  })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' })
  @ApiPayloadTooLargeResponse({
    description: 'Размер файла превышает допустимый лимит',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_SIZE, files: 1, fields: 0 },
    }),
  )
  async upload(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|gif|webp)$/,
            overrideMimeType: true,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    const extension =
      file.mimetype === 'image/jpeg'
        ? 'jpg'
        : file.mimetype.slice('image/'.length);
    const filename = `${randomUUID()}.${extension}`;
    const uploadsDirectory = join(process.cwd(), 'public', 'uploads');

    await mkdir(uploadsDirectory, { recursive: true });
    await writeFile(join(uploadsDirectory, filename), file.buffer, {
      flag: 'wx',
    });

    return { url: `/uploads/${filename}` };
  }
}
