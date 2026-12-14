import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import appConfig from './config/app.config';
import { dbConfig, TDbConfig } from './config/db.config';
import { mailConfig } from './config/mail.config';
import { UsersModule } from './users/users.module';
import { AllExceptionsFilter } from './common/filters/all-exception.filter';
import { SkillsModule } from './skills/skills.module';
import { FilesModule } from './files/files.module';
import { CategoriesModule } from './categories/categories.module';
import { RequestModule } from './request/request.module';
import { CitiesModule } from './cities/cities.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ThrottlerGuard, ThrottlerModule, minutes } from '@nestjs/throttler';
import { MailModule } from './mail/mail.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, dbConfig, mailConfig],
    }),
    ThrottlerModule.forRoot({
      errorMessage: 'Превышен лимит запросов. Повторите попытку позже.',
      throttlers: [{ ttl: minutes(1), limit: 100 }],
    }),
    TypeOrmModule.forRootAsync({
      inject: [dbConfig.KEY],
      useFactory: (config: TDbConfig) => config,
    }),
    UsersModule,
    AuthModule,
    SkillsModule,
    FilesModule,
    CategoriesModule,
    RequestModule,
    CitiesModule,
    NotificationsModule,
    MailModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
