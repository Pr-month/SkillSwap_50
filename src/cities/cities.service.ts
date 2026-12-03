import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { City } from './entities/city.entity';
import { CreateCityDto } from './dto/create-city.dto';
import { UpdateCityDto } from './dto/update-city.dto';
import { FindCitiesQueryDto } from './dto/find-cities-query.dto';

const MAX_CITIES = 10;

@Injectable()
export class CitiesService {
  constructor(
    @InjectRepository(City)
    private readonly citiesRepository: Repository<City>,
  ) {}

  async create(createCityDto: CreateCityDto): Promise<City> {
    const city = this.citiesRepository.create({ name: createCityDto.name });
    return this.citiesRepository.save(city);
  }

  findAll(query: FindCitiesQueryDto): Promise<City[]> {
    const where = query.search ? { name: ILike(`%${query.search}%`) } : {};

    return this.citiesRepository.find({
      where,
      order: { name: 'ASC' },
      take: MAX_CITIES,
    });
  }

  findOne(id: number) {
    return `This action returns a #${id} city`;
  }

  update(id: number, _updateCityDto: UpdateCityDto) {
    return `This action updates a #${id} city`;
  }

  async remove(id: number): Promise<{ id: number }> {
    const result = await this.citiesRepository.delete({ id });

    if (result.affected === 0) {
      throw new NotFoundException('Город не найден');
    }

    return { id };
  }
}
