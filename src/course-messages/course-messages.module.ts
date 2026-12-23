import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseMessage } from './entities/course-message.entity.js';
import { CourseMessagesService } from './course-messages.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { CourseMessagesController } from './course-messages.controller.js';
import { LessonMessagesController } from './lesson-messages.controller.js';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([CourseMessage])],
  controllers: [CourseMessagesController, LessonMessagesController],
  providers: [CourseMessagesService],
  exports: [TypeOrmModule],
})
export class CourseMessagesModule {}
