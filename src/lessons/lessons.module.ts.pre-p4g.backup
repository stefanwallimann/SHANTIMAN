import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module.js';
import { LessonsService } from './lessons.service.js';
import { LessonsController } from './lessons.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Lesson } from './entities/lesson.entity.js';
import { LessonTrainer } from './entities/lesson-trainer.entity.js';

@Module({
  imports: [
    CoursesModule,
    TypeOrmModule.forFeature([Lesson, LessonTrainer]),
  ],
  controllers: [LessonsController],
  providers: [LessonsService],
  exports: [
    TypeOrmModule,
  ],
})
export class LessonsModule {}
