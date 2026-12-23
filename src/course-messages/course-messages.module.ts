import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseMessage } from './entities/course-message.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([CourseMessage])],
  exports: [TypeOrmModule],
})
export class CourseMessagesModule {}
