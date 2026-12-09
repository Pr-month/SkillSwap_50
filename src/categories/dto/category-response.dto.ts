import { ApiProperty } from '@nestjs/swagger';

/** Основные поля категории без связей. */
export class CategoryItemDto {
  @ApiProperty({ type: 'integer', example: 1 })
  id!: number;

  @ApiProperty({ example: 'IT и программирование' })
  name!: string;
}

/** Родительская категория с непосредственными подкатегориями для каталога. */
export class CategoryResponseDto extends CategoryItemDto {
  @ApiProperty({
    type: [CategoryItemDto],
    description: 'Пустой массив, если подкатегорий нет',
  })
  children!: CategoryItemDto[];
}

/** Ответ создания: родитель загружается только при переданном parentId. */
export class CreatedCategoryResponseDto extends CategoryItemDto {
  @ApiProperty({ type: CategoryItemDto, nullable: true })
  parent!: CategoryItemDto | null;
}

/** Ответ удаления содержит идентификатор удалённой записи. */
export class DeleteCategoryResponseDto {
  @ApiProperty({ type: 'integer', example: 1 })
  id!: number;
}

/** Формат ошибок глобального AllExceptionsFilter. */
export class CategoryErrorResponseDto {
  @ApiProperty({ type: 'integer', example: 400 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message!: string | string[];

  @ApiProperty({ type: String, format: 'date-time' })
  timestamp!: string;

  @ApiProperty({ example: '/categories' })
  path!: string;
}
