import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { City } from '../cities/entities/city.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserGender } from './users.enums';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const comparePassword = bcrypt.compare as jest.MockedFunction<
  (password: string, hash: string) => Promise<boolean>
>;
const hashPassword = bcrypt.hash as jest.MockedFunction<
  (password: string, rounds: number) => Promise<string>
>;

describe('UsersService', () => {
  const usersRepository = {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };
  const citiesRepository = { findOne: jest.fn() };
  const city = Object.assign(new City(), { id: 11, name: 'Moscow' });
  const createDto = {
    name: 'User',
    email: 'user@example.com',
    password: 'stored-hash',
  };

  let service: UsersService;
  let user: User;

  beforeEach(async () => {
    jest.resetAllMocks();
    user = Object.assign(new User(), {
      id: 7,
      ...createDto,
      city,
      birthdate: new Date('2000-09-10T00:00:00Z'),
      gender: UserGender.FEMALE,
      about: null,
      avatar: null,
      refreshToken: 'stored-refresh-hash',
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: usersRepository },
        { provide: getRepositoryToken(City), useValue: citiesRepository },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('create', () => {
    it('saves a user with the selected city', async () => {
      citiesRepository.findOne.mockResolvedValue(city);
      usersRepository.create.mockReturnValue(user);
      usersRepository.save.mockResolvedValue(user);

      await expect(
        service.create({ ...createDto, cityId: city.id }),
      ).resolves.toBe(user);
      expect(citiesRepository.findOne).toHaveBeenCalledWith({
        where: { id: city.id },
      });
      expect(usersRepository.create).toHaveBeenCalledWith({
        ...createDto,
        city,
      });
      expect(usersRepository.save).toHaveBeenCalledWith(user);
    });

    it('saves a user without a city when no city ID is given', async () => {
      user.city = null;
      usersRepository.create.mockReturnValue(user);
      usersRepository.save.mockResolvedValue(user);

      await expect(service.create(createDto)).resolves.toBe(user);
      expect(citiesRepository.findOne).not.toHaveBeenCalled();
      expect(usersRepository.create).toHaveBeenCalledWith({
        ...createDto,
        city: null,
      });
      expect(usersRepository.save).toHaveBeenCalledWith(user);
    });

    it('rejects an unknown city before creating or saving the user', async () => {
      citiesRepository.findOne.mockResolvedValue(null);

      await expect(
        service.create({ ...createDto, cityId: city.id }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(usersRepository.create).not.toHaveBeenCalled();
      expect(usersRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('profile reads', () => {
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date('2025-07-01T00:00:00Z') });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('returns only public fields when listing users', async () => {
      const anotherUser = Object.assign(new User(), user, {
        id: 8,
        city: null,
        birthdate: null,
      });
      usersRepository.find.mockResolvedValue([user, anotherUser]);

      const firstProfile = {
        id: user.id,
        name: user.name,
        about: null,
        city,
        gender: user.gender,
        avatar: null,
        age: 24,
      };
      await expect(service.findAll()).resolves.toEqual([
        firstProfile,
        { ...firstProfile, id: anotherUser.id, city: null, age: null },
      ]);
      expect(usersRepository.find).toHaveBeenCalledWith({
        relations: { city: true },
        order: { id: 'ASC' },
      });
    });

    it('returns the requested profile without password or refresh token', async () => {
      usersRepository.findOne.mockResolvedValue(user);

      await expect(service.findMe(user.id)).resolves.toEqual({
        id: user.id,
        name: user.name,
        about: null,
        city,
        gender: user.gender,
        avatar: null,
        age: 24,
      });
      expect(usersRepository.findOne).toHaveBeenCalledWith({
        where: { id: user.id },
        relations: { city: true },
      });
    });

    it('rejects fetching a profile for an unknown user', async () => {
      usersRepository.findOne.mockResolvedValue(null);

      await expect(service.findMe(user.id)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findByEmail', () => {
    it('returns the user found by email', async () => {
      usersRepository.findOneBy.mockResolvedValue(user);

      await expect(service.findByEmail(user.email)).resolves.toBe(user);
      expect(usersRepository.findOneBy).toHaveBeenCalledWith({
        email: user.email,
      });
    });

    it('returns null if the email is unknown', async () => {
      usersRepository.findOneBy.mockResolvedValue(null);

      await expect(service.findByEmail(user.email)).resolves.toBeNull();
    });
  });

  describe('update', () => {
    it('saves the supplied profile changes and resolves the new city', async () => {
      const newCity = Object.assign(new City(), { id: 12, name: 'Kazan' });
      const { id, email, password, refreshToken } = user;
      const changes = {
        name: 'Updated name',
        about: 'Updated bio',
        gender: UserGender.MALE,
        avatar: '/uploads/avatar.png',
        birthdate: new Date('2001-01-01T00:00:00Z'),
      };
      usersRepository.findOne.mockResolvedValue(user);
      usersRepository.save.mockResolvedValue(user);
      citiesRepository.findOne.mockResolvedValue(newCity);

      await expect(
        service.update(id, { ...changes, cityId: newCity.id }),
      ).resolves.toBe(user);
      expect(usersRepository.findOne).toHaveBeenCalledWith({
        where: { id },
        relations: { city: true },
      });
      expect(citiesRepository.findOne).toHaveBeenCalledWith({
        where: { id: newCity.id },
      });
      expect(usersRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          ...changes,
          id,
          email,
          password,
          refreshToken,
          city: newCity,
        }),
      );
    });

    it('preserves profile fields omitted from a partial update', async () => {
      const before = { ...user };
      usersRepository.findOne.mockResolvedValue(user);
      usersRepository.save.mockResolvedValue(user);

      await service.update(user.id, { name: 'Updated name' });

      expect(citiesRepository.findOne).not.toHaveBeenCalled();
      expect(usersRepository.save).toHaveBeenCalledWith({
        ...before,
        name: 'Updated name',
      });
    });

    it('clears the city when the payload explicitly contains null', async () => {
      usersRepository.findOne.mockResolvedValue(user);
      usersRepository.save.mockResolvedValue(user);

      await service.update(
        user.id,
        plainToInstance(UpdateUserDto, { cityId: null }),
      );

      expect(citiesRepository.findOne).not.toHaveBeenCalled();
      expect(usersRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: user.id, city: null }),
      );
    });

    it('rejects an unknown user without writing', async () => {
      usersRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update(user.id, { name: 'Updated name' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(usersRepository.save).not.toHaveBeenCalled();
    });

    it('rejects an unknown replacement city without writing', async () => {
      usersRepository.findOne.mockResolvedValue(user);
      citiesRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update(user.id, { cityId: city.id + 1 }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(usersRepository.save).not.toHaveBeenCalled();
    });
  });

  it.each(['new-refresh-hash', null])(
    'updates only the refresh token field to %s',
    async (tokenHash) => {
      await service.updateRefreshToken(user.id, tokenHash);

      expect(usersRepository.update).toHaveBeenCalledWith(user.id, {
        refreshToken: tokenHash,
      });
    },
  );

  describe('updatePassword', () => {
    const dto = {
      currentPassword: 'old-password',
      newPassword: 'new-password',
    };

    it('hashes the new password and writes it only if the previous hash still matches', async () => {
      usersRepository.findOneBy.mockResolvedValue(user);
      comparePassword.mockResolvedValue(true);
      hashPassword.mockResolvedValue('new-hash');
      usersRepository.update.mockResolvedValue({ affected: 1 });

      await expect(
        service.updatePassword(user.id, dto),
      ).resolves.toBeUndefined();
      expect(usersRepository.findOneBy).toHaveBeenCalledWith({ id: user.id });
      expect(comparePassword).toHaveBeenCalledWith(
        dto.currentPassword,
        user.password,
      );
      expect(hashPassword).toHaveBeenCalledWith(dto.newPassword, 10);
      expect(usersRepository.update).toHaveBeenCalledWith(
        { id: user.id, password: user.password },
        { password: 'new-hash' },
      );
    });

    it('rejects an unknown user before comparing or writing', async () => {
      usersRepository.findOneBy.mockResolvedValue(null);

      await expect(service.updatePassword(user.id, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(comparePassword).not.toHaveBeenCalled();
      expect(usersRepository.update).not.toHaveBeenCalled();
    });

    it('rejects an incorrect current password before hashing or writing', async () => {
      usersRepository.findOneBy.mockResolvedValue(user);
      comparePassword.mockResolvedValue(false);

      await expect(service.updatePassword(user.id, dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(hashPassword).not.toHaveBeenCalled();
      expect(usersRepository.update).not.toHaveBeenCalled();
    });

    it('returns a conflict if another update already changed the stored hash', async () => {
      usersRepository.findOneBy.mockResolvedValue(user);
      comparePassword.mockResolvedValue(true);
      hashPassword.mockResolvedValue('new-hash');
      usersRepository.update.mockResolvedValue({ affected: 0 });

      await expect(service.updatePassword(user.id, dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(usersRepository.update).toHaveBeenCalledTimes(1);
    });
  });
});
