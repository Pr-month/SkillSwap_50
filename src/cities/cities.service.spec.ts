import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CitiesService } from './cities.service';
import { City } from './entities/city.entity';
import { FindCitiesQueryDto } from './dto/find-cities-query.dto';

describe('CitiesService', () => {
  let service: CitiesService;
  let repositoryMock: Partial<Repository<City>>;

  beforeEach(async () => {
    repositoryMock = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitiesService,
        {
          provide: getRepositoryToken(City),
          useValue: repositoryMock,
        },
      ],
    }).compile();

    service = module.get<CitiesService>(CitiesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('должен быть определён', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('должен создать и сохранить новый город', async () => {
      const createCityDto = { name: 'Казань' };
      const createdCity = { name: 'Казань' } as City;
      const savedCity = { id: 1, name: 'Казань' } as City;

      (repositoryMock.create as jest.Mock).mockReturnValueOnce(createdCity);
      (repositoryMock.save as jest.Mock).mockResolvedValueOnce(savedCity);

      const result = await service.create(createCityDto);

      expect(result).toEqual(savedCity);
      expect(repositoryMock.create).toHaveBeenCalledWith(createCityDto);
      expect(repositoryMock.save).toHaveBeenCalledWith(createdCity);
    });
  });

  describe('findAll', () => {
    it('должен вернуть список городов без поиска', async () => {
      const cities: City[] = [
        { id: 1, name: 'Москва' } as City,
        { id: 2, name: 'Казань' } as City,
      ];

      (repositoryMock.find as jest.Mock).mockResolvedValueOnce(cities);

      const result = await service.findAll({});

      expect(result).toEqual(cities);
      expect(repositoryMock.find).toHaveBeenCalledWith({
        where: {},
        order: { name: 'ASC' },
        take: 10,
      });
    });

    it('должен вернуть список городов с поиском по названию', async () => {
      const cities: City[] = [{ id: 1, name: 'Казань' } as City];

      (repositoryMock.find as jest.Mock).mockResolvedValueOnce(cities);

      const result = await service.findAll({ search: 'Каз' });

      expect(result).toEqual(cities);
      expect(repositoryMock.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { name: expect.anything() },
          order: { name: 'ASC' },
          take: 10,
        }),
      );
    });

    it('должен вернуть пустой массив, если городов нет', async () => {
      (repositoryMock.find as jest.Mock).mockResolvedValueOnce([]);

      const result = await service.findAll({});

      expect(result).toEqual([]);
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('findOne', () => {
    it('должен вернуть строку с id города', () => {
      const result = service.findOne(5);
      expect(result).toBe('This action returns a #5 city');
    });

    it('должен вернуть корректный формат строки для любого id', () => {
      expect(service.findOne(1)).toBe('This action returns a #1 city');
      expect(service.findOne(100)).toBe('This action returns a #100 city');
    });
  });

  describe('update', () => {
    it('должен обновить название города', async () => {
      const existingCity = { id: 1, name: 'Казань' } as City;
      const updateDto = { name: 'Уфа' };
      const updatedCity = { id: 1, name: 'Уфа' } as City;

      (repositoryMock.findOneBy as jest.Mock).mockResolvedValueOnce(existingCity);
      (repositoryMock.save as jest.Mock).mockResolvedValueOnce(updatedCity);

      const result = await service.update(1, updateDto);

      expect(result).toEqual(updatedCity);
      expect(repositoryMock.findOneBy).toHaveBeenCalledWith({ id: 1 });
      expect(repositoryMock.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1, name: 'Уфа' }),
      );
    });

    it('должен выбросить NotFoundException, если город не найден', async () => {
      (repositoryMock.findOneBy as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.update(999, { name: 'Новый' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('должен удалить город и вернуть его id', async () => {
      (repositoryMock.delete as jest.Mock).mockResolvedValueOnce({ affected: 1 });

      const result = await service.remove(1);

      expect(result).toEqual({ id: 1 });
      expect(repositoryMock.delete).toHaveBeenCalledWith({ id: 1 });
    });

    it('должен выбросить NotFoundException, если город не найден', async () => {
      (repositoryMock.delete as jest.Mock).mockResolvedValueOnce({ affected: 0 });

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });
  });
});
