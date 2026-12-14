import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { Request } from './entities/request.entity';
import { Skill } from '../skills/entities/skill.entity';
import { RequestService } from './request.service';

describe('RequestService', () => {
  let service: RequestService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RequestService,
        { provide: getRepositoryToken(Request), useValue: {} },
        { provide: getRepositoryToken(Skill), useValue: {} },
        { provide: NotificationsGateway, useValue: { notifyUser: jest.fn() } },
      ],
    }).compile();

    service = module.get<RequestService>(RequestService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
