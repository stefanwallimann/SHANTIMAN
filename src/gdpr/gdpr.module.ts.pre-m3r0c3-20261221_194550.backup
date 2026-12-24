import {
  Module,
} from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  GdprService,
} from './gdpr.service.js';

import {
  UsersModule,
} from '../users/users.module.js';

import {
  AuditModule,
} from '../audit/audit.module.js';

import {
  GdprController,
} from './gdpr.controller.js';

import {
  User,
} from '../users/entities/user.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  Booking,
} from '../bookings/entities/booking.entity.js';

import {
  Attendance,
} from '../attendances/entities/attendance.entity.js';

import {
  Notification,
} from '../notifications/entities/notification.entity.js';

import {
  AuditLog,
} from '../audit/entities/audit-log.entity.js';

@Module({
  imports: [
    UsersModule,
    AuditModule,

    TypeOrmModule.forFeature([
      User,
      Membership,
      Booking,
      Attendance,
      Notification,
      AuditLog,
    ]),
  ],

  controllers: [
    GdprController,
  ],

  providers: [
    GdprService,
  ],

  exports: [
    GdprService,
  ],
})
export class GdprModule {}
