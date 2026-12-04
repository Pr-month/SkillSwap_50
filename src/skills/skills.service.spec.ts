import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { FindManyOptions } from 'typeorm';
import { SkillsService } from './skills.service';
import { Skill } from './entities/skill.entity';
import { User } from '../users/entities/user.entity';

describe('SkillsService', () => {
  let service: SkillsService;

  const mockQueryBuilder = {
    select: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    getRawMany: jest.fn<Promise<{ ownerId: number }[]>, []>(),
  };

  const mockSkillsRepo = {
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(() => mockQueryBuilder),
  };

  const mockUsersRepo = {
    find: jest.fn<Promise<User[]>, [FindManyOptions<User>?]>(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SkillsService,
        { provide: getRepositoryToken(Skill), useValue: mockSkillsRepo },
        { provide: getRepositoryToken(User), useValue: mockUsersRepo },
      ],
    }).compile();

    service = module.get<SkillsService>(SkillsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findSimilarUsers', () => {
    it('throws NotFoundException if skill does not exist', async () => {
      mockSkillsRepo.findOne.mockResolvedValue(null);

      await expect(service.findSimilarUsers(42)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockSkillsRepo.createQueryBuilder).not.toHaveBeenCalled();
      expect(mockUsersRepo.find).not.toHaveBeenCalled();
    });

    it('returns empty array when no other owners in category', async () => {
      mockSkillsRepo.findOne.mockResolvedValue({
        id: 1,
        category: { id: 7 },
        owner: { id: 100 },
      });
      mockQueryBuilder.getRawMany.mockResolvedValue([]);

      const result = await service.findSimilarUsers(1);

      expect(result).toEqual([]);
      expect(mockUsersRepo.find).not.toHaveBeenCalled();
    });

    it('returns users by distinct owners in same category, excluding owner, limit 10', async () => {
      mockSkillsRepo.findOne.mockResolvedValue({
        id: 1,
        category: { id: 7 },
        owner: { id: 100 },
      });
      mockQueryBuilder.getRawMany.mockResolvedValue([
        { ownerId: 200 },
        { ownerId: 201 },
      ]);
      const users = [
        { id: 200, name: 'Alice' },
        { id: 201, name: 'Bob' },
      ];
      mockUsersRepo.find.mockResolvedValue(users as User[]);

      const result = await service.findSimilarUsers(1);

      expect(mockSkillsRepo.createQueryBuilder).toHaveBeenCalledWith('skill');
      expect(mockQueryBuilder.limit).toHaveBeenCalledWith(10);

      const findArg = mockUsersRepo.find.mock.calls[0][0];
      expect(findArg?.relations).toEqual({ city: true });
      expect(findArg?.order).toEqual({ id: 'ASC' });
      expect(findArg?.select).toEqual({
        id: true,
        name: true,
        about: true,
        avatar: true,
        city: { id: true, name: true },
      });

      expect(result).toEqual(users);
    });
  });
});
