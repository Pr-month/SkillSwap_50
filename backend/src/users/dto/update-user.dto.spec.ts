import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateUserDto } from './update-user.dto';

const createDto = (payload: Record<string, unknown>) =>
  plainToInstance(UpdateUserDto, payload, { enableImplicitConversion: true });

describe('UpdateUserDto', () => {
  it('принимает дату рождения строкой ISO 8601', async () => {
    const errors = await validate(
      createDto({
        name: 'Анна',
        about: 'Описание',
        birthdate: '1990-05-15',
        gender: 'FEMALE',
        cityId: 1,
      }),
    );

    expect(errors).toHaveLength(0);
  });

  it('отклоняет некорректную дату рождения', async () => {
    const errors = await validate(createDto({ birthdate: 'не дата' }));

    expect(errors).toEqual([
      expect.objectContaining({ property: 'birthdate' }),
    ]);
  });
});
