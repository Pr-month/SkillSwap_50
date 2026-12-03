import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CitiesService } from './cities.service';
import { City } from './entities/city.entity';

describe('CitiesService', () => {
  let service: CitiesService;
  const deleteCity = jest.fn();
  const createCity = jest.fn();
  const saveCity = jest.fn();

  beforeEach(async () => {
    deleteCity.mockReset();
    createCity.mockReset();
    saveCity.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitiesService,
        {
          provide: getRepositoryToken(City),
          useValue: { delete: deleteCity, create: createCity, save: saveCity },
        },
      ],
    }).compile();

    service = module.get<CitiesService>(CitiesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('сохраняет новый город', async () => {
    const city = { id: 1, name: 'Казань' };
    createCity.mockReturnValueOnce(city);
    saveCity.mockResolvedValueOnce(city);

    await expect(service.create({ name: 'Казань' })).resolves.toEqual(city);
    expect(createCity).toHaveBeenCalledWith({ name: 'Казань' });
    expect(saveCity).toHaveBeenCalledWith(city);
  });

  it('возвращает id удалённого города', async () => {
    deleteCity.mockResolvedValueOnce({ affected: 1 });

    await expect(service.remove(1)).resolves.toEqual({ id: 1 });
    expect(deleteCity).toHaveBeenCalledWith({ id: 1 });
  });

  it('возвращает ошибку, если город не найден', async () => {
    deleteCity.mockResolvedValueOnce({ affected: 0 });

    await expect(service.remove(1)).rejects.toThrow(NotFoundException);
  });
});
