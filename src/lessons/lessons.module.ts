import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Lesson } from './entities/lesson.entity.js';
import { LessonTrainer } from './entities/lesson-trainer.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lesson, LessonTrainer]),
  ],
  exports: [
    TypeOrmModule,
  ],
})
export class LessonsModule {}
