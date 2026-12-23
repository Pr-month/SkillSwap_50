import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { City } from '../cities/entities/city.entity';
import { calculateAge } from '../common/utils/calculate-age';
import { UpdatePasswordDto } from './dto/update-password.dto';
import * as bcrypt from 'bcrypt';

/**
 * Оставляет от ISO-даты только календарную часть YYYY-MM-DD.
 * Время и смещение часового пояса к дате рождения не относятся.
 */
function normalizeBirthdate(value: string | null | undefined): string | null {
  if (!value) return null;

  return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(City)
    private readonly citiesRepository: Repository<City>,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    const { cityId, birthdate, ...rest } = createUserDto;

    let city: City | null = null;
    if (cityId !== undefined && cityId !== null) {
      city = await this.citiesRepository.findOne({ where: { id: cityId } });
      if (!city) {
        throw new NotFoundException(`City with id ${cityId} not found`);
      }
    }

    const newUser = this.usersRepository.create({
      ...rest,
      city,
      birthdate: normalizeBirthdate(birthdate),
    });
    return this.usersRepository.save(newUser);
  }

  async findAll() {
    const users = await this.usersRepository.find({
      relations: { city: true },
      order: { id: 'ASC' },
    });

    return users.map((user) => this.toProfile(user));
  }

  async findOne(id: number) {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { city: true },
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return this.toProfile(user);
  }

  async findMe(id: number) {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { city: true },
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return this.toProfile(user);
  }

  /** Публичные поля профиля без email, пароля, токенов и ролей. */
  private toProfile(user: User) {
    return {
      id: user.id,
      name: user.name,
      about: user.about,
      city: user.city,
      gender: user.gender,
      avatar: user.avatar,
      age: calculateAge(user.birthdate),
    };
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.usersRepository.findOneBy({ email });
    return user;
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { city: true },
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    if (updateUserDto.cityId !== undefined) {
      if (updateUserDto.cityId === null) {
        user.city = null;
      } else {
        const city = await this.citiesRepository.findOne({
          where: { id: updateUserDto.cityId },
        });
        if (!city) {
          throw new NotFoundException(
            `City with id ${updateUserDto.cityId} not found`,
          );
        }
        user.city = city;
      }
    }

    if (updateUserDto.name !== undefined) user.name = updateUserDto.name;
    if (updateUserDto.about !== undefined) user.about = updateUserDto.about;
    if (updateUserDto.birthdate !== undefined) {
      user.birthdate = normalizeBirthdate(updateUserDto.birthdate);
    }
    if (updateUserDto.gender !== undefined) user.gender = updateUserDto.gender;
    if (updateUserDto.avatar !== undefined) user.avatar = updateUserDto.avatar;

    return this.usersRepository.save(user);
  }

  async updateRefreshToken(id: number, tokenHash: string | null) {
    await this.usersRepository.update(id, { refreshToken: tokenHash });
  }

  async updatePassword(
    id: number,
    updatePasswordDto: UpdatePasswordDto,
  ): Promise<void> {
    const user = await this.usersRepository.findOneBy({ id });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    const isMatch = await bcrypt.compare(
      updatePasswordDto.currentPassword,
      user.password,
    );

    if (!isMatch) {
      throw new BadRequestException('Введен неверный пароль');
    }

    const updatedPassword = await bcrypt.hash(
      updatePasswordDto.newPassword,
      10,
    );

    const result = await this.usersRepository.update(
      { id, password: user.password },
      { password: updatedPassword },
    );

    if (result.affected === 0) {
      throw new ConflictException(
        'Пароль уже изменён. Повторите запрос с текущим паролем',
      );
    }
  }
}
