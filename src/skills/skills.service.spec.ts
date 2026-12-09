import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FindManyOptions } from 'typeorm';
import { SkillsService } from './skills.service';
import { Skill } from './entities/skill.entity';
import { User } from '../users/entities/user.entity';
import { FilesService } from '../files/files.service';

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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SkillsService,
        { provide: getRepositoryToken(Skill), useValue: mockSkillsRepo },
        { provide: getRepositoryToken(User), useValue: mockUsersRepo },
        FilesService,
      ],
    }).compile();

    service = module.get<SkillsService>(SkillsService);
    filesService = module.get<FilesService>(FilesService);
    jest.clearAllMocks();
    mockSkillsRepo.remove.mockResolvedValue(undefined);
    mockSkillsRepo.exists.mockResolvedValue(false);
    mockUsersRepo.exists.mockResolvedValue(false);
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

  describe('remove', () => {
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
