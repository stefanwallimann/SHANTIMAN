import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { LessonsService } from './lessons.service.js';
import { LessonCheckinService } from './lesson-checkin.service.js';
import { LessonAttendanceService } from './lesson-attendance.service.js';
import { LessonConflictsService } from './lesson-conflicts.service.js';
import { LessonPlanningController } from './lesson-planning.controller.js';
import { LessonTrainersService } from './lesson-trainers.service.js';
import { LessonTrainerAttendanceController } from './lesson-trainer-attendance.controller.js';
import { LessonTrainerAttendanceService } from './lesson-trainer-attendance.service.js';
import { LessonsController } from './lessons.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Lesson } from './entities/lesson.entity.js';
import { LessonTrainer } from './entities/lesson-trainer.entity.js';
import { LessonCheckin } from './entities/lesson-checkin.entity.js';
import { LessonAttendance } from './entities/lesson-attendance.entity.js';

@Module({
  imports: [
    CoursesModule,
    AuthModule,
    TypeOrmModule.forFeature([Lesson, LessonTrainer, LessonCheckin, LessonAttendance]),
  ],
  controllers: [
    LessonsController, LessonPlanningController,
    LessonTrainerAttendanceController,
  ],
  providers: [
    LessonsService, LessonCheckinService, LessonAttendanceService,
    LessonTrainersService, LessonConflictsService,
    LessonTrainerAttendanceService,
  ],
  exports: [
    TypeOrmModule,
  ],
})
export class LessonsModule {}
