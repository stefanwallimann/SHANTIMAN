#!/bin/bash

cat > src/reminders/reminders.module.ts <<'TS'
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
  NotificationsModule,
} from '../notifications/notifications.module.js';

import {
  RemindersService,
} from './reminders.service.js';

@Module({

  imports: [

    TypeOrmModule.forFeature([
      Membership,
    ]),

    NotificationsModule,
  ],

  providers: [
    RemindersService,
  ],

  exports: [
    RemindersService,
  ],
})
export class RemindersModule {}
TS

echo "✅ RemindersModule created"
