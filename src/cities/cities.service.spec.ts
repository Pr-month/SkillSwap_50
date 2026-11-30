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
  const findOneBy = jest.fn();

  beforeEach(async () => {
    deleteCity.mockReset();
    createCity.mockReset();
    saveCity.mockReset();
    findOneBy.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitiesService,
        {
          provide: getRepositoryToken(City),
          useValue: {
            delete: deleteCity,
            create: createCity,
            save: saveCity,
            findOneBy,
          },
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

  it('обновляет название города', async () => {
    const city = { id: 1, name: 'Казань' };
    findOneBy.mockResolvedValueOnce(city);
    saveCity.mockImplementationOnce((value: { id: number; name: string }) =>
      Promise.resolve(value),
    );

    await expect(service.update(1, { name: 'Уфа' })).resolves.toEqual({
      id: 1,
      name: 'Уфа',
    });
    expect(findOneBy).toHaveBeenCalledWith({ id: 1 });
    expect(saveCity).toHaveBeenCalledWith({ id: 1, name: 'Уфа' });
  });

  it('возвращает ошибку, если обновляемый город не найден', async () => {
    findOneBy.mockResolvedValueOnce(null);

    await expect(service.update(1, { name: 'Уфа' })).rejects.toThrow(
      NotFoundException,
    );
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
