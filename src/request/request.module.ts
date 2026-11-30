import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RequestService } from './request.service';
import { RequestController } from './request.controller';
import { Request } from './entities/request.entity';
import { User } from '../users/entities/user.entity';
import { Skill } from '../skills/entities/skill.entity';
import { NotificationsGateway } from 'src/notifications/notifications.gateway';

@Module({
  imports: [
    TypeOrmModule.forFeature([Request, User, Skill]),
    NotificationsGateway,
  ],
  controllers: [RequestController],
  providers: [RequestService],
})
export class RequestModule {}
