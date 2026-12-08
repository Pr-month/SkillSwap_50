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
import { ApiTags } from '@nestjs/swagger';
import { Request as ExpressRequest } from 'express';
import { RequestService } from './request.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { JwtPayload } from '../auth/auth.types';
import {
  ApiCreateRequest,
  ApiFindAllRequests,
  ApiFindRequest,
  ApiIncomingRequests,
  ApiOutgoingRequests,
  ApiRemoveRequest,
  ApiUpdateRequest,
} from './request.swagger';

@ApiTags('requests')
@Controller('requests')
export class RequestController {
  constructor(private readonly requestsService: RequestService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  @ApiCreateRequest()
  create(
    @Body() dto: CreateRequestDto,
    @Req() req: ExpressRequest & { user: JwtPayload },
  ) {
    return this.requestsService.create(req.user.sub, dto);
  }

  @Get()
  @ApiFindAllRequests()
  findAll() {
    return this.requestsService.findAll();
  }

  @Get('incoming')
  @UseGuards(AccessTokenGuard)
  @ApiIncomingRequests()
  findIncoming(@Req() req: ExpressRequest & { user: JwtPayload }) {
    return this.requestsService.findIncoming(req.user.sub);
  }

  @Get('outgoing')
  @UseGuards(AccessTokenGuard)
  @ApiOutgoingRequests()
  findOutgoing(@Req() req: ExpressRequest & { user: JwtPayload }) {
    return this.requestsService.findOutgoing(req.user.sub);
  }

  @Get(':id')
  @ApiFindRequest()
  findOne(@Param('id') id: string) {
    return this.requestsService.findOne(+id);
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.OK)
  @ApiUpdateRequest()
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
  @ApiRemoveRequest()
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: ExpressRequest & { user: JwtPayload },
  ) {
    return this.requestsService.remove(id, req.user.sub, req.user.role);
  }
}
