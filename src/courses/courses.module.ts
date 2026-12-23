import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CoursesService } from './courses.service.js';
import { CoursesController } from './courses.controller.js';
import { CourseResponsibilityService } from './course-responsibility.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Course } from './entities/course.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([Course, CourseTrainer]),
  ],
  controllers: [CoursesController],
  providers: [CourseResponsibilityService, CoursesService],
  exports: [
    TypeOrmModule,
    CoursesService,
  ],
})
export class CoursesModule {}
