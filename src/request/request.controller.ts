import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request as ExpressRequest } from 'express';
import { RequestService } from './request.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import {
  DeleteRequestResponseDto,
  RequestResponseDto,
} from './dto/request-response.dto';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { JwtPayload } from '../auth/auth.types';

@ApiTags('requests')
@Controller('requests')
export class RequestController {
  constructor(private readonly requestsService: RequestService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Отправить заявку на обмен' })
  @ApiCreatedResponse({ type: RequestResponseDto })
  @ApiBadRequestResponse({
    description: 'Навыки совпадают или заявка отправлена самому себе',
  })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' })
  @ApiForbiddenResponse({ description: 'Можно предлагать только свой навык' })
  @ApiNotFoundResponse({ description: 'Навык не найден' })
  create(
    @Body() dto: CreateRequestDto,
    @Req() req: ExpressRequest & { user: JwtPayload },
  ) {
    return this.requestsService.create(req.user.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Получить все заявки' })
  @ApiOkResponse({ schema: { type: 'string' } })
  findAll() {
    return this.requestsService.findAll();
  }

  @Get('incoming')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Входящие заявки' })
  @ApiOkResponse({ type: RequestResponseDto, isArray: true })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' })
  findIncoming(@Req() req: ExpressRequest & { user: JwtPayload }) {
    return this.requestsService.findIncoming(req.user.sub);
  }

  @Get('outgoing')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Исходящие заявки' })
  @ApiOkResponse({ type: RequestResponseDto, isArray: true })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' })
  findOutgoing(@Req() req: ExpressRequest & { user: JwtPayload }) {
    return this.requestsService.findOutgoing(req.user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получить заявку по id' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ schema: { type: 'string' } })
  findOne(@Param('id') id: string) {
    return this.requestsService.findOne(+id);
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Принять или отклонить входящую заявку' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: RequestResponseDto })
  @ApiBadRequestResponse({
    description: 'Менять можно только заявку в статусе pending',
  })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' })
  @ApiForbiddenResponse({ description: 'Можно менять только входящие заявки' })
  @ApiNotFoundResponse({ description: 'Заявка не найдена' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRequestDto,
    @Req() req: ExpressRequest & { user: JwtPayload },
  ) {
    return this.requestsService.updateStatus(req.user.sub, id, dto.status);
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Удалить заявку' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: DeleteRequestResponseDto })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' })
  @ApiForbiddenResponse({
    description: 'Удалять можно свою исходящую заявку или любую, если вы админ',
  })
  @ApiNotFoundResponse({ description: 'Заявка не найдена' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: ExpressRequest & { user: JwtPayload },
  ) {
    return this.requestsService.remove(id, req.user.sub, req.user.role);
  }
}
