import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Course } from './entities/course.entity.js';
import { CourseScheduleEntry } from './entities/course-schedule-entry.entity.js';

import { CoursesController } from './courses.controller.js';

import { CoursesService } from './courses.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Course, CourseScheduleEntry])],

  controllers: [CoursesController],

  providers: [CoursesService],

  exports: [CoursesService],
})
export class CoursesModule {}
