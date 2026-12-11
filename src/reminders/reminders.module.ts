import {
  Module,
} from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  Tenant,
} from '../tenants/entities/tenant.entity.js';

import {
  NotificationsModule,
} from '../notifications/notifications.module.js';

import {
  RemindersService,
} from './reminders.service.js';

import {
  RemindersScheduler,
} from './reminders.scheduler.js';

@Module({

  imports: [

    TypeOrmModule.forFeature([
      Membership,
      Tenant,
    ]),

    NotificationsModule,
  ],

  providers: [
    RemindersService,
    RemindersScheduler,
  ],

  exports: [
    RemindersService,
  ],
})
export class RemindersModule {}
