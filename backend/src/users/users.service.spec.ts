import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { City } from '../cities/entities/city.entity';
import { UserGender } from './users.enums';
import { calculateAge } from '../common/utils/calculate-age';

describe('UsersService', () => {
  let service: UsersService;
  const usersRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };
  const citiesRepository = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: usersRepository,
        },
        {
          provide: getRepositoryToken(City),
          useValue: citiesRepository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns a public profile by id without private fields', async () => {
    const city = { id: 7, name: 'Москва' };
    const birthdate = new Date('1990-05-15T00:00:00.000Z');
    const user = {
      id: 1,
      name: 'Иван',
      email: 'ivan@example.com',
      password: 'secret',
      about: 'Люблю ритм и кофе',
      birthdate,
      city,
      gender: UserGender.MALE,
      avatar: '/uploads/avatar.jpg',
      refreshToken: 'refresh',
    };
    usersRepository.findOne.mockResolvedValue(user);

    await expect(service.findOne(1)).resolves.toEqual({
      id: 1,
      name: 'Иван',
      about: 'Люблю ритм и кофе',
      city,
      gender: UserGender.MALE,
      avatar: '/uploads/avatar.jpg',
      age: calculateAge(birthdate),
    });
    expect(usersRepository.findOne).toHaveBeenCalledWith({
      where: { id: 1 },
      relations: { city: true },
    });
  });

  it('throws NotFoundException for an unknown user id', async () => {
    usersRepository.findOne.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('saves birthdate as a calendar date string without Date conversion', async () => {
    const city = { id: 7, name: 'Москва' };
    const user = {
      id: 1,
      name: 'Иван',
      birthdate: null,
      city: null,
    };
    usersRepository.findOne.mockResolvedValue(user);
    citiesRepository.findOne.mockResolvedValue(city);
    let savedUser: { city: typeof city; birthdate: string | null } | undefined;
    usersRepository.save.mockImplementation((updatedUser: unknown) => {
      savedUser = updatedUser as {
        city: typeof city;
        birthdate: string | null;
      };
      return Promise.resolve(updatedUser);
    });

    await service.update(1, {
      name: 'Иван',
      birthdate: '1990-05-15',
      cityId: city.id,
    });

    expect(savedUser?.city).toEqual(city);
    expect(savedUser?.birthdate).toBe('1990-05-15');
  });

  it('drops the time and timezone part of an ISO birthdate', async () => {
    const user = {
      id: 1,
      name: 'Иван',
      birthdate: null,
      city: null,
    };
    usersRepository.findOne.mockResolvedValue(user);
    let savedUser: { birthdate: string | null } | undefined;
    usersRepository.save.mockImplementation((updatedUser: unknown) => {
      savedUser = updatedUser as { birthdate: string | null };
      return Promise.resolve(updatedUser);
    });

    await service.update(1, {
      birthdate: '1990-05-15T23:30:00.000+03:00',
    });

    expect(savedUser?.birthdate).toBe('1990-05-15');
  });
});
