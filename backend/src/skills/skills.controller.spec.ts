import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';
import { Skill } from './entities/skill.entity';
import { User } from '../users/entities/user.entity';
import { Category } from '../categories/entities/category.entity';
import { FilesService } from '../files/files.service';

describe('SkillsController', () => {
  let controller: SkillsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SkillsController],
      providers: [
        SkillsService,
        { provide: getRepositoryToken(Skill), useValue: {} },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: getRepositoryToken(Category), useValue: {} },
        FilesService,
      ],
    }).compile();

    controller = module.get<SkillsController>(SkillsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findSimilar delegates to service.findSimilarUsers', async () => {
    const users = [{ id: 1, name: 'A' }];
    const spy = jest
      .spyOn(controller['skillsService'], 'findSimilarUsers')
      .mockResolvedValue(users as unknown as User[]);

    const result = await controller.findSimilar(42);

    expect(spy).toHaveBeenCalledWith(42);
    expect(result).toBe(users);
  });
});
