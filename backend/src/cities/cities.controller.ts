import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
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
import { CitiesService } from './cities.service';
import { CreateCityDto } from './dto/create-city.dto';
import { UpdateCityDto } from './dto/update-city.dto';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/users.enums';
import { FindCitiesQueryDto } from './dto/find-cities-query.dto';
import {
  CityResponseDto,
  DeleteCityResponseDto,
} from './dto/city-response.dto';

@ApiTags('cities')
@Controller('cities')
export class CitiesController {
  constructor(private readonly citiesService: CitiesService) {}

  @Post()
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Добавить город' })
  @ApiCreatedResponse({ type: CityResponseDto })
  create(@Body() createCityDto: CreateCityDto) {
    return this.citiesService.create(createCityDto);
  }

  @Get()
  @ApiOperation({ summary: 'Получить список городов' })
  @ApiOkResponse({ type: CityResponseDto, isArray: true })
  findAll(@Query() query: FindCitiesQueryDto) {
    return this.citiesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получить город по id' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ schema: { type: 'string' } })
  findOne(@Param('id') id: string) {
    return this.citiesService.findOne(+id);
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Обновить город' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: CityResponseDto })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCityDto: UpdateCityDto,
  ) {
    return this.citiesService.update(id, updateCityDto);
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Удалить город' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: DeleteCityResponseDto })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен токен' })
  @ApiForbiddenResponse({ description: 'Доступно только администратору' })
  @ApiNotFoundResponse({ description: 'Город не найден' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.citiesService.remove(id);
  }
}
