import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  Attendance,
} from './entities/attendance.entity.js';

import {
  Booking,
} from '../bookings/entities/booking.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  MembershipProduct,
} from '../memberships/entities/membership-product.entity.js';

import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';

import {
  Course,
} from '../courses/entities/course.entity.js';

import {
  CourseSession,
} from '../course-sessions/entities/course-session.entity.js';

import {
  User,
} from '../users/entities/user.entity.js';

import {
  AttendancesController,
} from './attendances.controller.js';

import {
  AttendancesService,
} from './attendances.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Attendance,
      Booking,

      Membership,
      MembershipProduct,
      MembershipTransaction,

      Course,
      CourseSession,

      User,
    ]),
  ],

  controllers: [
    AttendancesController,
  ],

  providers: [
    AttendancesService,
  ],

  exports: [
    AttendancesService,
  ],
})
export class AttendancesModule {}
