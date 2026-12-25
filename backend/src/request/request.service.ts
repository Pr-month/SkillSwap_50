import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Request } from './entities/request.entity';
import { Skill } from '../skills/entities/skill.entity';
import { CreateRequestDto } from './dto/create-request.dto';
import { RequestStatus } from './request.enums';
import { UserRole } from '../users/users.enums';
import { User } from '../users/entities/user.entity';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { MailService } from '../mail/mail.service';

@Injectable()
export class RequestService {
  private readonly logger = new Logger(RequestService.name);

  constructor(
    @InjectRepository(Request)
    private readonly requestsRepository: Repository<Request>,
    @InjectRepository(Skill)
    private readonly skillsRepository: Repository<Skill>,
    private readonly notificationsGateway: NotificationsGateway,
    @Optional()
    private readonly mailService?: MailService,
  ) {}

  async create(userId: number, dto: CreateRequestDto): Promise<Request> {
    if (dto.offeredSkillId === dto.requestedSkillId) {
      throw new BadRequestException(
        'Offered and requested skills must be different',
      );
    }

    const [offeredSkill, requestedSkill] = await Promise.all([
      this.skillsRepository.findOne({
        where: { id: dto.offeredSkillId },
        relations: { owner: true },
      }),
      this.skillsRepository.findOne({
        where: { id: dto.requestedSkillId },
        relations: { owner: true },
      }),
    ]);

    if (!offeredSkill) {
      throw new NotFoundException('Offered skill not found');
    }
    if (!requestedSkill) {
      throw new NotFoundException('Requested skill not found');
    }

    if (offeredSkill.owner.id !== userId) {
      throw new ForbiddenException('You can only offer your own skill');
    }

    const receiver = requestedSkill.owner;

    if (receiver.id === userId) {
      throw new BadRequestException('Cannot send request to yourself');
    }

    const request = this.requestsRepository.create({
      sender: { id: userId },
      receiver,
      offeredSkill,
      requestedSkill,
    });

    const savedRequest = await this.requestsRepository.save(request);

    // Перезагружаем с relations, чтобы в уведомлении были полные данные отправителя
    const fullRequest = await this.requestsRepository.findOne({
      where: { id: savedRequest.id },
      relations: {
        sender: true,
        receiver: true,
        offeredSkill: true,
        requestedSkill: true,
      },
    });

    this.notificationsGateway.notifyUser(receiver.id, 'notificateNewRequest', {
      requestId: savedRequest.id,
      senderId: userId,
      senderName: fullRequest?.sender?.name ?? null,
      offeredSkillTitle: offeredSkill.title,
      requestedSkillTitle: requestedSkill.title,
      message: `Поступила новая заявка от ${fullRequest?.sender?.name ?? 'пользователя'}`,
    });

    this.sendNewRequestEmail(
      receiver,
      fullRequest?.sender?.name ?? 'пользователя',
      offeredSkill.title,
      requestedSkill.title,
      savedRequest.id,
    );

    return fullRequest ?? savedRequest;
  }

  async remove(
    requestId: number,
    userId: number,
    userRole: UserRole,
  ): Promise<{ id: number }> {
    const request = await this.requestsRepository.findOne({
      where: { id: requestId },
      relations: { sender: true },
    });

    if (!request) {
      throw new NotFoundException(`Request with id ${requestId} not found`);
    }

    const isSender = request.sender.id === userId;
    const isAdmin = userRole === UserRole.ADMIN;

    if (!isSender && !isAdmin) {
      throw new ForbiddenException(
        'You can only delete requests you sent yourself',
      );
    }

    // TypeORM после remove() очищает primary key у переданной сущности,
    // поэтому id нужно сохранить заранее: иначе в ответ уйдёт { id: undefined }.
    const deletedId = request.id;
    await this.requestsRepository.remove(request);

    return { id: deletedId };
  }

  findIncoming(userId: number): Promise<Request[]> {
    return this.requestsRepository.find({
      where: {
        receiver: { id: userId },
        status: In([RequestStatus.PENDING, RequestStatus.IN_PROGRESS]),
      },
      relations: {
        sender: true,
        offeredSkill: true,
        requestedSkill: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  findOutgoing(userId: number): Promise<Request[]> {
    return this.requestsRepository.find({
      where: {
        sender: { id: userId },
        status: In([RequestStatus.PENDING, RequestStatus.IN_PROGRESS]),
      },
      relations: {
        receiver: true,
        offeredSkill: true,
        requestedSkill: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  async updateStatus(
    userId: number,
    requestId: number,
    status: RequestStatus,
  ): Promise<Request> {
    const request = await this.requestsRepository.findOne({
      where: { id: requestId },
      relations: {
        sender: true,
        receiver: true,
        offeredSkill: true,
        requestedSkill: true,
      },
    });

    if (!request) {
      throw new NotFoundException(`Request with id ${requestId} not found`);
    }

    if (request.receiver.id !== userId) {
      throw new ForbiddenException('You can only update incoming requests');
    }

    if (request.status !== RequestStatus.PENDING) {
      throw new BadRequestException(
        'Only pending requests can be accepted or rejected',
      );
    }

    request.status = status;
    request.isRead = true;

    const saved = await this.requestsRepository.save(request);

    if (status === RequestStatus.ACCEPTED) {
      this.notificationsGateway.notifyUser(
        request.sender.id,
        'notificateRequestAccepted',
        {
          requestId: saved.id,
          status: saved.status,
          offeredSkillTitle: request.offeredSkill.title,
          requestedSkillTitle: request.requestedSkill.title,
          message: 'Ваша заявка принята',
        },
      );
      this.sendRequestStatusEmail(
        request,
        status,
        request.offeredSkill.title,
        request.requestedSkill.title,
      );
    } else if (status === RequestStatus.REJECTED) {
      this.notificationsGateway.notifyUser(
        request.sender.id,
        'notificateRequestRejected',
        {
          requestId: saved.id,
          status: saved.status,
          offeredSkillTitle: request.offeredSkill.title,
          requestedSkillTitle: request.requestedSkill.title,
          message: 'Ваша заявка отклонена',
        },
      );
      this.sendRequestStatusEmail(
        request,
        status,
        request.offeredSkill.title,
        request.requestedSkill.title,
      );
    }

    return saved;
  }

  private sendNewRequestEmail(
    receiver: User,
    senderName: string,
    offeredSkillTitle: string,
    requestedSkillTitle: string,
    requestId: number,
  ): void {
    if (!this.mailService) {
      return;
    }

    void Promise.resolve(
      this.mailService.sendNewRequestNotification({
        requestId,
        receiver,
        senderName,
        offeredSkillTitle,
        requestedSkillTitle,
      }),
    ).catch((error: unknown) => {
      this.logger.error(
        `Не удалось отправить письмо о заявке ${requestId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });
  }

  private sendRequestStatusEmail(
    request: Request,
    status: RequestStatus,
    offeredSkillTitle: string,
    requestedSkillTitle: string,
  ): void {
    if (!this.mailService) {
      return;
    }

    void Promise.resolve(
      this.mailService.sendRequestStatusNotification({
        requestId: request.id,
        sender: request.sender,
        receiverName: request.receiver.name,
        status: status === RequestStatus.ACCEPTED ? 'accepted' : 'rejected',
        offeredSkillTitle,
        requestedSkillTitle,
      }),
    ).catch((error: unknown) => {
      this.logger.error(
        `Не удалось отправить письмо по заявке ${request.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });
  }
}
