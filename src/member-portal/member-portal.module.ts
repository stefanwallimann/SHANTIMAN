import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { Course } from '../courses/entities/course.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import { LessonCheckin } from '../lessons/entities/lesson-checkin.entity.js';
import { LessonAttendance } from '../lessons/entities/lesson-attendance.entity.js';

import { UsersModule }
  from '../users/users.module.js';

import { MembershipsModule }
  from '../memberships/memberships.module.js';

import { NotificationsModule }
  from '../notifications/notifications.module.js';

import { MemberPortalController }
  from './member-portal.controller.js';

import { MemberPortalService }
  from './member-portal.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Tenant, Course, CourseEnrollment, LessonCheckin, LessonAttendance]),
    UsersModule,
    MembershipsModule,
    NotificationsModule,
  ],

  controllers: [
    MemberPortalController,
  ],

  providers: [
    MemberPortalService,
  ],
})
export class MemberPortalModule {}
