import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseMessage } from './entities/course-message.entity.js';
import { CourseMessagesService } from './course-messages.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([CourseMessage])],
  providers: [CourseMessagesService],
  exports: [TypeOrmModule],
})
export class CourseMessagesModule {}
