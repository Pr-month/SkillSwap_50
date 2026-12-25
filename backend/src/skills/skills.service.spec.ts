import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { FindManyOptions } from 'typeorm';
import { SkillsService } from './skills.service';
import { Skill } from './entities/skill.entity';
import { User } from '../users/entities/user.entity';
import { Category } from '../categories/entities/category.entity';
import { FilesService } from '../files/files.service';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';
import { PaginationQueryDto, SortOrder } from './dto/pagination-query.dto';

describe('SkillsService', () => {
  let service: SkillsService;
  let filesService: FilesService;

  const mockQueryBuilder = {
    select: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    getRawMany: jest.fn<Promise<{ ownerId: number }[]>, []>(),
    relation: jest.fn().mockReturnThis(),
    of: jest.fn().mockReturnThis(),
    add: jest.fn().mockResolvedValue({}),
    remove: jest.fn().mockResolvedValue({}),
  };

  const mockSkillsRepo = {
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    exists: jest.fn(),
    createQueryBuilder: jest.fn(() => mockQueryBuilder),
  };

  const mockUsersRepo = {
    exists: jest.fn(),
    find: jest.fn<Promise<User[]>, [FindManyOptions<User>?]>(),
  };

  const mockCategoriesRepo = {
    exists: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SkillsService,
        { provide: getRepositoryToken(Skill), useValue: mockSkillsRepo },
        { provide: getRepositoryToken(User), useValue: mockUsersRepo },
        { provide: getRepositoryToken(Category), useValue: mockCategoriesRepo },
        FilesService,
      ],
    }).compile();

    service = module.get<SkillsService>(SkillsService);
    filesService = module.get<FilesService>(FilesService);

    jest.clearAllMocks();
    mockSkillsRepo.remove.mockResolvedValue(undefined);
    mockSkillsRepo.exists.mockResolvedValue(false);
    mockUsersRepo.exists.mockResolvedValue(false);
    mockCategoriesRepo.exists.mockResolvedValue(true);
  });

  it('должен быть определён', () => {
    expect(service).toBeDefined();
  });

  describe('findSimilarUsers', () => {
    it('выбрасывает NotFoundException, если навык не найден', async () => {
      mockSkillsRepo.findOne.mockResolvedValue(null);

      await expect(service.findSimilarUsers(42)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('возвращает пустой массив, если нет других владельцев в категории', async () => {
      mockSkillsRepo.findOne.mockResolvedValue({
        id: 1,
        category: { id: 7 },
        owner: { id: 100 },
      });
      mockQueryBuilder.getRawMany.mockResolvedValue([]);

      const result = await service.findSimilarUsers(1);

      expect(result).toEqual([]);
    });

    it('возвращает пользователей с другими владельцами в той же категории', async () => {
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

      expect(result).toEqual(users);
      expect(mockUsersRepo.find).toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('должен создать навык и вернуть SkillResponseDto', async () => {
      const createDto: CreateSkillDto = {
        name: 'TypeScript',
        description: 'Язык программирования TypeScript',
        skillImages: ['image1.jpg'],
        categoryId: 1,
      };
      const ownerId = 100;

      const createdSkill = {
        id: 1,
        title: 'TypeScript',
        description: 'Язык программирования TypeScript',
        images: ['image1.jpg'],
        category: { id: 1 },
        owner: { id: 100 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.create.mockReturnValue(createdSkill);
      mockSkillsRepo.save.mockResolvedValue(createdSkill);

      const result = await service.create(createDto, ownerId);

      expect(result).toEqual({
        id: 1,
        name: 'TypeScript',
        description: 'Язык программирования TypeScript',
        skillImages: ['image1.jpg'],
        authorId: 100,
        likedByUserIds: [],
      });
      expect(mockSkillsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'TypeScript',
          owner: { id: 100 },
        }),
      );
      expect(mockSkillsRepo.save).toHaveBeenCalled();
    });

    it('должен создать навык с пустыми изображениями, если они не указаны', async () => {
      const createDto: CreateSkillDto = {
        name: 'JavaScript',
        description: 'Язык программирования JavaScript для веба',
        categoryId: 2,
      };
      const ownerId = 50;

      const createdSkill = {
        id: 2,
        title: 'JavaScript',
        description: 'Язык программирования JavaScript для веба',
        images: [],
        category: { id: 2 },
        owner: { id: 50 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.create.mockReturnValue(createdSkill);
      mockSkillsRepo.save.mockResolvedValue(createdSkill);

      const result = await service.create(createDto, ownerId);

      expect(result.skillImages).toEqual([]);
    });

    it('выбрасывает BadRequestException, если категория не найдена', async () => {
      mockCategoriesRepo.exists.mockResolvedValue(false);

      await expect(
        service.create(
          {
            name: 'TypeScript',
            description: 'Язык программирования TypeScript',
            categoryId: 999999,
          },
          100,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(mockSkillsRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('должен вернуть список навыков с пагинацией', async () => {
      const skills = [
        {
          id: 1,
          title: 'TypeScript',
          description: 'TS',
          images: ['img1.jpg'],
          owner: { id: 100 },
          favoritedByUsers: [{ id: 1 }],
        },
        {
          id: 2,
          title: 'JavaScript',
          description: 'JS',
          images: [],
          owner: { id: 101 },
          favoritedByUsers: [],
        },
      ];

      mockSkillsRepo.findAndCount.mockResolvedValue([skills, 2]);

      const paginationQuery: PaginationQueryDto = {
        offset: 0,
        limit: 10,
        sortBy: 'id',
        order: SortOrder.ASC,
      };

      const result = await service.findAll(paginationQuery);

      expect(result.total).toBe(2);
      expect(result.skills.length).toBe(2);
      expect(result.skills[0].name).toBe('TypeScript');
      expect(mockSkillsRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 10,
        }),
      );
    });

    it('должен вернуть пустой список, если навыков нет', async () => {
      mockSkillsRepo.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll({
        offset: 0,
        limit: 10,
      });

      expect(result.skills).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('должен использовать сортировку по умолчанию', async () => {
      mockSkillsRepo.findAndCount.mockResolvedValue([[], 0]);

      await service.findAll({});

      expect(mockSkillsRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          order: { id: 'ASC' },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('должен вернуть навык по id', async () => {
      const skill = {
        id: 1,
        title: 'TypeScript',
        description: 'TS',
        images: ['img1.jpg'],
        owner: { id: 100 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.findOne.mockResolvedValue(skill);

      const result = await service.findOne(1);

      expect(result).toEqual({
        id: 1,
        name: 'TypeScript',
        description: 'TS',
        skillImages: ['img1.jpg'],
        authorId: 100,
        likedByUserIds: [],
      });
    });

    it('должен выбросить NotFoundException, если навык не найден', async () => {
      mockSkillsRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('должен обновить навык', async () => {
      const existingSkill = {
        id: 1,
        title: 'Old Name',
        description: 'Old Desc',
        images: ['old.jpg'],
        owner: { id: 100 },
        favoritedByUsers: [],
      };

      const updateDto: UpdateSkillDto = {
        name: 'New Name',
        description: 'New Desc',
      };

      const updatedSkill = {
        ...existingSkill,
        title: 'New Name',
        description: 'New Desc',
      };

      mockSkillsRepo.findOne
        .mockResolvedValueOnce(existingSkill)
        .mockResolvedValueOnce(updatedSkill);
      mockSkillsRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.update(1, 100, updateDto);

      expect(result.name).toBe('New Name');
      expect(mockSkillsRepo.update).toHaveBeenCalledWith(
        { id: 1 },
        expect.objectContaining({
          title: 'New Name',
          description: 'New Desc',
        }),
      );
    });

    it('должен выбросить ForbiddenException, если навык не принадлежит пользователю', async () => {
      const existingSkill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 200 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.findOne.mockResolvedValue(existingSkill);

      await expect(service.update(1, 100, { name: 'New' })).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('должен выбросить NotFoundException, если навык не найден', async () => {
      mockSkillsRepo.findOne.mockResolvedValue(null);

      await expect(service.update(999, 100, { name: 'New' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('должен вернуть навык без изменений, если DTO пустой', async () => {
      const existingSkill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 100 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.findOne.mockResolvedValue(existingSkill);

      const result = await service.update(1, 100, {});

      expect(result.name).toBe('Skill');
      expect(mockSkillsRepo.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('должен удалить навык и вернуть id', async () => {
      const skill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 100 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.findOne.mockResolvedValue(skill);
      mockSkillsRepo.remove.mockResolvedValue(skill);

      const result = await service.remove(1, 100);

      expect(result).toEqual({ id: 1 });
      expect(mockSkillsRepo.remove).toHaveBeenCalledWith(skill);
    });

    it('должен выбросить ForbiddenException, если навык не принадлежит пользователю', async () => {
      const skill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 200 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.findOne.mockResolvedValue(skill);

      await expect(service.remove(1, 100)).rejects.toThrow(ForbiddenException);
    });

    it('должен выбросить NotFoundException, если навык не найден', async () => {
      mockSkillsRepo.findOne.mockResolvedValue(null);

      await expect(service.remove(999, 100)).rejects.toThrow(NotFoundException);
    });
  });

  describe('addToFavorite', () => {
    it('должен добавить навык в избранное', async () => {
      const skill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 100 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.findOne
        .mockResolvedValueOnce(skill)
        .mockResolvedValueOnce({
          ...skill,
          favoritedByUsers: [{ id: 50 }],
        });

      mockQueryBuilder.relation.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.of.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.add.mockResolvedValue({});

      const result = await service.addToFavorite(1, 50);

      expect(result.likedByUserIds).toContain('50');
      expect(mockQueryBuilder.add).toHaveBeenCalledWith(50);
    });

    it('должен выбросить NotFoundException, если навык не найден', async () => {
      mockSkillsRepo.findOne.mockResolvedValue(null);

      await expect(service.addToFavorite(999, 50)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('должен выбросить ConflictException, если уже в избранном', async () => {
      const skill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 100 },
        favoritedByUsers: [{ id: 50 }],
      };

      mockSkillsRepo.findOne.mockResolvedValue(skill);

      await expect(service.addToFavorite(1, 50)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('removeFromFavorite', () => {
    it('должен удалить навык из избранного', async () => {
      const skill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 100 },
        favoritedByUsers: [{ id: 50 }],
      };

      mockSkillsRepo.findOne
        .mockResolvedValueOnce(skill)
        .mockResolvedValueOnce({
          ...skill,
          favoritedByUsers: [],
        });

      mockQueryBuilder.relation.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.of.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.remove.mockResolvedValue({});

      const result = await service.removeFromFavorite(1, 50);

      expect(result.likedByUserIds).toEqual([]);
      expect(mockQueryBuilder.remove).toHaveBeenCalledWith(50);
    });

    it('должен выбросить NotFoundException, если навык не найден', async () => {
      mockSkillsRepo.findOne.mockResolvedValue(null);

      await expect(service.removeFromFavorite(999, 50)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('должен выбросить NotFoundException, если навык не в избранном', async () => {
      const skill = {
        id: 1,
        title: 'Skill',
        description: 'Desc',
        images: [],
        owner: { id: 100 },
        favoritedByUsers: [],
      };

      mockSkillsRepo.findOne.mockResolvedValue(skill);

      await expect(service.removeFromFavorite(1, 50)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove uploaded images', () => {
    const imageA = '/uploads/123e4567-e89b-12d3-a456-426614174000.png';
    const imageB = '/uploads/123e4567-e89b-12d3-a456-426614174001.webp';
    let deleteImage: jest.SpyInstance;

    beforeEach(() => {
      mockSkillsRepo.findOne.mockResolvedValue({
        id: 25,
        owner: { id: 7 },
        images: [imageA, imageB],
      });
      deleteImage = jest
        .spyOn(filesService, 'deleteUploadedImage')
        .mockResolvedValue(undefined);
    });

    afterEach(() => {
      deleteImage.mockRestore();
    });

    it('deletes a skill and its unique uploaded images', async () => {
      await expect(service.remove(25, 7)).resolves.toEqual({ id: 25 });

      expect(mockSkillsRepo.remove).toHaveBeenCalledTimes(1);
      expect(mockSkillsRepo.exists).toHaveBeenCalledTimes(2);
      expect(mockUsersRepo.exists).toHaveBeenCalledTimes(2);
      expect(deleteImage).toHaveBeenCalledWith(imageA);
      expect(deleteImage).toHaveBeenCalledWith(imageB);
      expect(deleteImage).toHaveBeenCalledTimes(2);
      expect(mockSkillsRepo.remove.mock.invocationCallOrder[0]).toBeLessThan(
        deleteImage.mock.invocationCallOrder[0],
      );
    });

    it('keeps an image used by another skill', async () => {
      mockSkillsRepo.exists.mockResolvedValueOnce(true);
      await service.remove(25, 7);

      expect(deleteImage).not.toHaveBeenCalledWith(imageA);
      expect(deleteImage).toHaveBeenCalledWith(imageB);
    });

    it('keeps an image used as a user avatar', async () => {
      mockUsersRepo.exists.mockResolvedValueOnce(true);
      await service.remove(25, 7);

      expect(deleteImage).not.toHaveBeenCalledWith(imageA);
      expect(deleteImage).toHaveBeenCalledWith(imageB);
    });

    it('ignores external URLs, unsafe paths and duplicates', async () => {
      mockSkillsRepo.findOne.mockResolvedValueOnce({
        id: 25,
        owner: { id: 7 },
        images: [
          'https://other.example.com/photo.png',
          '/uploads/../../other-file.png',
          imageA,
          imageA,
        ],
      });

      await service.remove(25, 7);
      expect(deleteImage).toHaveBeenCalledTimes(1);
      expect(deleteImage).toHaveBeenCalledWith(imageA);
    });

    it('does not delete any file without authorization', async () => {
      await expect(service.remove(25, 3)).rejects.toThrow(ForbiddenException);
      expect(mockSkillsRepo.remove).not.toHaveBeenCalled();
      expect(deleteImage).not.toHaveBeenCalled();
    });

    it('does not delete files for a missing skill', async () => {
      mockSkillsRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.remove(25, 7)).rejects.toThrow(NotFoundException);
      expect(deleteImage).not.toHaveBeenCalled();
    });

    it('does not delete files if deleting the record fails', async () => {
      mockSkillsRepo.remove.mockRejectedValueOnce(new Error('DB error'));
      await expect(service.remove(25, 7)).rejects.toThrow('DB error');
      expect(deleteImage).not.toHaveBeenCalled();
    });

    it('does not report successful DB deletion as failed when file removal fails', async () => {
      deleteImage.mockRejectedValueOnce(new Error('EACCES'));
      await expect(service.remove(25, 7)).resolves.toEqual({ id: 25 });
      expect(deleteImage).toHaveBeenCalledTimes(2);
    });
  });
});
