import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CoursesService } from './courses.service.js';
import { CourseEnrollmentService } from './course-enrollment.service.js';
import { CoursesController } from './courses.controller.js';
import { CourseEnrollmentsController } from './course-enrollments.controller.js';
import { CourseResponsibilityService } from './course-responsibility.service.js';
import { CourseTrainersService } from './course-trainers.service.js';
import { CourseTrainersController } from './course-trainers.controller.js';
import { StudioOwnersController } from './studio-owners.controller.js';
import { StudioStaffController } from './studio-staff.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Course } from './entities/course.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';
import { CourseEnrollment } from './entities/course-enrollment.entity.js';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([Course, CourseTrainer, CourseEnrollment]),
  ],
  controllers: [CoursesController, CourseEnrollmentsController, CourseTrainersController, StudioOwnersController, StudioStaffController],
  providers: [CourseResponsibilityService, CoursesService, CourseEnrollmentService, CourseTrainersService],
  exports: [
    TypeOrmModule,
    CoursesService,
    CourseEnrollmentService,
  ],
})
export class CoursesModule {}
