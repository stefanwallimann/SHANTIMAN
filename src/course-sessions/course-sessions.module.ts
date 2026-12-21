import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from '../courses/entities/course.entity.js';
import { TenantStaff } from '../tenants/entities/tenant-staff.entity.js';
import { TenantLocation } from '../tenants/entities/tenant-location.entity.js';

import {
  CourseSession,
} from './entities/course-session.entity.js';

import {
  CourseSessionsController,
} from './course-sessions.controller.js';

import {
  CourseSessionsService,
} from './course-sessions.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CourseSession,
      Course,
      TenantStaff,
      TenantLocation,
    ]),
  ],

  controllers: [
    CourseSessionsController,
  ],

  providers: [
    CourseSessionsService,
  ],

  exports: [
    CourseSessionsService,
  ],
})
export class CourseSessionsModule {}
