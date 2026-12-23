import { Module } from '@nestjs/common';
import { CourseResponsibilityService } from './course-responsibility.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Course } from './entities/course.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Course, CourseTrainer]),
  ],
  providers: [CourseResponsibilityService],
  exports: [
    TypeOrmModule,
  ],
})
export class CoursesModule {}
