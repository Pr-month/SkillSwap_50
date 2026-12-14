import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { describe, jest, beforeEach, expect, it } from '@jest/globals';
import { CategoriesService } from './categories.service';
import { Category } from './entities/category.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-categories.dto';

describe('CategoriesService', () => {
  type MockFn = jest.Mock<(...args: any[]) => any>;
  let service: CategoriesService;
  let repository: {
    findOneBy: MockFn;
    findOne: MockFn;
    create: MockFn;
    save: MockFn;
    remove: MockFn;
  };

  beforeEach(async () => {
    repository = {
      findOneBy: jest.fn<(...args: any[]) => any>(),
      findOne: jest.fn<(...args: any[]) => any>(),
      create: jest.fn<(...args: any[]) => any>(),
      save: jest.fn<(...args: any[]) => any>(),
      remove: jest.fn<(...args: any[]) => any>(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: getRepositoryToken(Category), useValue: repository },
      ],
    }).compile();

    service = module.get(CategoriesService);
  });

  describe('create', () => {
    it('создаёт основную категорию и не ищет родителя', async () => {
      const dto: CreateCategoryDto = { name: 'Музыка' };
      const newCategory = { name: 'Музыка', parent: null };
      const savedCategory = { id: 1, name: 'Музыка', parent: null };
      repository.create.mockReturnValue(newCategory);
      repository.save.mockResolvedValue(savedCategory);

      const result = await service.create(dto);

      expect(repository.findOneBy).not.toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith({
        name: 'Музыка',
        parent: null,
      });
      expect(repository.save).toHaveBeenCalledWith(newCategory);
      expect(result).toEqual(savedCategory);
    });

    it('создаёт подкатегорию с найденным родителем', async () => {
      const dto: CreateCategoryDto = { name: 'Игра на барабанах', parentId: 1 };
      const parent = { id: 1, name: 'Музыка' };
      const newCategory = { name: 'Игра на барабанах', parent };
      const savedCategory = { id: 2, name: 'Игра на барабанах', parent };
      repository.findOneBy.mockResolvedValue(parent);
      repository.create.mockReturnValue(newCategory);
      repository.save.mockResolvedValue(savedCategory);

      const result = await service.create(dto);

      expect(repository.findOneBy).toHaveBeenCalledWith({ id: 1 });
      expect(repository.create).toHaveBeenCalledWith({
        name: 'Игра на барабанах',
        parent,
      });
      expect(result).toEqual(savedCategory);
    });

    it('бросает NotFoundException, если родителя нет', async () => {
      const dto: CreateCategoryDto = {
        name: 'Игра на барабанах',
        parentId: 999,
      };
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toThrow(NotFoundException);
      expect(repository.create).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('бросает NotFoundException, если категории нет', async () => {
      const dto: UpdateCategoryDto = { name: 'Новое имя' };
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.update(999, dto)).rejects.toThrow(NotFoundException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('меняет имя и сохраняет категорию', async () => {
      const existing = { id: 1, name: 'Музыка' };
      const dto: UpdateCategoryDto = { name: 'Музыкальные инструменты' };
      repository.findOneBy.mockResolvedValue(existing);
      repository.save.mockImplementation((category: Category) =>
        Promise.resolve(category),
      );

      const result = await service.update(1, dto);

      expect(repository.findOneBy).toHaveBeenCalledWith({ id: 1 });
      expect(repository.save).toHaveBeenCalledWith({
        id: 1,
        name: 'Музыкальные инструменты',
      });
      expect(result.name).toBe('Музыкальные инструменты');
    });
  });

  describe('remove', () => {
    it('бросает NotFoundException, если категории нет', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
      expect(repository.remove).not.toHaveBeenCalled();
    });

    it('бросает ConflictException, если есть подкатегории', async () => {
      repository.findOne.mockResolvedValue({
        id: 1,
        name: 'Музыка',
        children: [{ id: 2 }],
        skills: [],
      });

      await expect(service.remove(1)).rejects.toThrow(ConflictException);
      expect(repository.remove).not.toHaveBeenCalled();
    });

    it('бросает ConflictException, если есть навыки', async () => {
      repository.findOne.mockResolvedValue({
        id: 2,
        name: 'Игра на барабанах',
        children: [],
        skills: [{ id: 10 }],
      });

      await expect(service.remove(2)).rejects.toThrow(ConflictException);
      expect(repository.remove).not.toHaveBeenCalled();
    });

    it('удаляет пустую категорию и возвращает её id', async () => {
      const category = { id: 1, name: 'Музыка', children: [], skills: [] };
      repository.findOne.mockResolvedValue(category);
      repository.remove.mockResolvedValue(category);

      const result = await service.remove(1);

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: { children: true, skills: true },
      });
      expect(repository.remove).toHaveBeenCalledWith(category);
      expect(result).toEqual({ id: 1 });
    });
  });
});
