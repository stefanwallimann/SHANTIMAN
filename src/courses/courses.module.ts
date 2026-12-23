import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Course } from './entities/course.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Course, CourseTrainer]),
  ],
  exports: [
    TypeOrmModule,
  ],
})
export class CoursesModule {}
