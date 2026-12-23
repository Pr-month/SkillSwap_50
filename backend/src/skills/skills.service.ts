import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsOrder, In, Like, Repository } from 'typeorm';
import { Skill } from './entities/skill.entity';
import { User } from '../users/entities/user.entity';
import { CreateSkillDto } from './dto/create-skill.dto';
import { PaginationQueryDto, SortOrder } from './dto/pagination-query.dto';
import { SkillResponseDto } from './dto/skill-response.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';
import { FilesService } from '../files/files.service';
import { Category } from '../categories/entities/category.entity';

@Injectable()
export class SkillsService {
  private readonly logger = new Logger(SkillsService.name);

  constructor(
    @InjectRepository(Skill)
    private readonly skillsRepository: Repository<Skill>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    private readonly filesService: FilesService,
  ) {}

  async findSimilarUsers(skillId: number): Promise<User[]> {
    const skill = await this.skillsRepository.findOne({
      where: { id: skillId },
      relations: { category: true, owner: true },
    });

    if (!skill) {
      throw new NotFoundException(`Skill with id ${skillId} not found`);
    }

    const rows = await this.skillsRepository
      .createQueryBuilder('skill')
      .select('owner.id', 'ownerId')
      .innerJoin('skill.owner', 'owner')
      .innerJoin('skill.category', 'category')
      .where('category.id = :categoryId', { categoryId: skill.category.id })
      .andWhere('owner.id != :ownerId', { ownerId: skill.owner.id })
      .groupBy('owner.id')
      .orderBy('owner.id', 'ASC')
      .limit(10)
      .getRawMany<{ ownerId: number }>();

    const ownerIds = rows.map((row) => row.ownerId);
    if (ownerIds.length === 0) {
      return [];
    }

    return this.usersRepository.find({
      where: { id: In(ownerIds) },
      select: {
        id: true,
        name: true,
        about: true,
        avatar: true,
        city: { id: true, name: true },
      },
      relations: { city: true },
      order: { id: 'ASC' },
    });
  }

  async create(
    { name, description, skillImages, categoryId }: CreateSkillDto,
    ownerId: number,
  ): Promise<SkillResponseDto> {
    const categoryExists = await this.categoriesRepository.exists({
      where: { id: categoryId },
    });
    if (!categoryExists) {
      throw new BadRequestException(`Категория с id ${categoryId} не найдена`);
    }

    const skill = this.skillsRepository.create({
      title: name,
      description,
      images: skillImages ?? [],
      category: { id: categoryId },
      owner: { id: ownerId },
      favoritedByUsers: [],
    });

    return this.toResponse(await this.skillsRepository.save(skill));
  }

  async findAll(paginationQuery: PaginationQueryDto): Promise<{
    skills: SkillResponseDto[];
    total: number;
  }> {
    const {
      offset = 0,
      limit = 10,
      sortBy = 'id',
      order = SortOrder.ASC,
    } = paginationQuery;
    const sortColumn = sortBy === 'name' ? 'title' : sortBy;
    const orderConfig: FindOptionsOrder<Skill> = {
      [sortColumn]: order,
      id: sortColumn === 'id' ? order : SortOrder.ASC,
    };
    const [skills, total] = await this.skillsRepository.findAndCount({
      skip: offset,
      take: limit,
      order: orderConfig,
      relations: { owner: true, favoritedByUsers: true },
      relationLoadStrategy: 'query',
    });

    return {
      skills: skills.map((skill) => this.toResponse(skill)),
      total,
    };
  }

  private toResponse(skill: Skill): SkillResponseDto {
    return {
      id: skill.id,
      name: skill.title,
      description: skill.description,
      skillImages: skill.images,
      authorId: skill.owner.id,
      likedByUserIds: skill.favoritedByUsers.map(({ id }) => String(id)),
    };
  }

  async findOne(id: number): Promise<SkillResponseDto> {
    return this.toResponse(await this.findSkill(id));
  }

  async update(
    id: number,
    ownerId: number,
    { name, description, skillImages }: UpdateSkillDto,
  ): Promise<SkillResponseDto> {
    const skill = await this.findSkill(id);
    if (skill.owner.id !== ownerId) {
      throw new ForbiddenException('Можно обновлять только свои навыки');
    }

    const changes = {
      ...(name !== undefined && { title: name }),
      ...(description !== undefined && { description }),
      ...(skillImages !== undefined && { images: skillImages ?? [] }),
    };
    if (Object.keys(changes).length === 0) {
      return this.toResponse(skill);
    }

    await this.skillsRepository.update({ id }, changes);
    return this.findOne(id);
  }

  private async findSkill(id: number): Promise<Skill> {
    const skill = await this.skillsRepository.findOne({
      where: { id },
      relations: { owner: true, favoritedByUsers: true },
    });
    if (!skill) {
      throw new NotFoundException('Навык не найден');
    }
    return skill;
  }

  async remove(id: number, userId: number): Promise<{ id: number }> {
    const skill = await this.skillsRepository.findOne({
      where: { id },
      relations: { owner: true },
    });

    if (!skill) {
      throw new NotFoundException(`Skill with id ${id} not found`);
    }

    if (skill.owner.id !== userId) {
      throw new ForbiddenException('You can only delete your own skills');
    }

    const imageUrls = [...new Set(skill.images ?? [])];
    // Delete the database record first. On database failure the files are kept.
    await this.skillsRepository.remove(skill);

    for (const url of imageUrls) {
      const filename = this.filesService.getUploadedFilename(url);
      if (!filename) {
        // Do not delete external files or interpret arbitrary paths as filenames.
        continue;
      }

      try {
        // Upload URLs are not exclusive to a skill: they may also be used
        // by another skill, or as a user's avatar.
        const stillUsedBySkill = await this.skillsRepository.exists({
          where: { images: Like(`%${filename}%`) },
        });
        if (stillUsedBySkill) {
          continue;
        }

        const stillUsedAsAvatar = await this.usersRepository.exists({
          where: { avatar: Like(`%${filename}%`) },
        });
        if (!stillUsedAsAvatar) {
          await this.filesService.deleteUploadedImage(url);
        }
      } catch (error) {
        // The skill is already removed; do not report the entire deletion
        // as failed because one file could not be cleaned up.
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Could not clean up image ${filename}: ${reason}`);
      }
    }

    return { id };
  }

  async addToFavorite(
    skillId: number,
    userId: number,
  ): Promise<SkillResponseDto> {
    const skill = await this.skillsRepository.findOne({
      where: { id: skillId },
      relations: { owner: true, favoritedByUsers: true },
    });

    if (!skill) {
      throw new NotFoundException('Навык не найден');
    }

    const isAlreadyFavorite = skill.favoritedByUsers.some(
      (user) => user.id === userId,
    );

    if (isAlreadyFavorite) {
      throw new ConflictException('Навык уже добавлен в избранное');
    }

    await this.skillsRepository
      .createQueryBuilder()
      .relation(Skill, 'favoritedByUsers')
      .of(skillId)
      .add(userId);

    const updatedSkill = await this.skillsRepository.findOne({
      where: { id: skillId },
      relations: { owner: true, favoritedByUsers: true },
    });

    return this.toResponse(updatedSkill!);
  }

  async removeFromFavorite(
    skillId: number,
    userId: number,
  ): Promise<SkillResponseDto> {
    const skill = await this.skillsRepository.findOne({
      where: { id: skillId },
      relations: { owner: true, favoritedByUsers: true },
    });

    if (!skill) {
      throw new NotFoundException('Навык не найден');
    }

    const isFavorite = skill.favoritedByUsers.some(
      (user) => user.id === userId,
    );

    if (!isFavorite) {
      throw new NotFoundException('Навык не в избранном');
    }

    await this.skillsRepository
      .createQueryBuilder()
      .relation(Skill, 'favoritedByUsers')
      .of(skillId)
      .remove(userId);

    const updatedSkill = await this.skillsRepository.findOne({
      where: { id: skillId },
      relations: { owner: true, favoritedByUsers: true },
    });

    return this.toResponse(updatedSkill!);
  }
}
