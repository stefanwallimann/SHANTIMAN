#!/bin/bash

cat > src/reminders/reminders.scheduler.ts <<'TS'
import {
  Injectable,
} from '@nestjs/common';

import {
  Cron,
  CronExpression,
} from '@nestjs/schedule';

import {
  RemindersService,
} from './reminders.service.js';

@Injectable()
export class RemindersScheduler {

  constructor(
    private readonly reminders:
      RemindersService,
  ) {}

  @Cron(
    CronExpression
      .EVERY_DAY_AT_MIDNIGHT,
  )
  async processMembershipReminders() {

    console.log(
      '[Reminder] Membership expiration scan',
    );

    /*
      später:
      tenant loop
    */
  }

  @Cron(
    CronExpression
      .EVERY_DAY_AT_1AM,
  )
  async processCreditReminders() {

    console.log(
      '[Reminder] Credit scan',
    );
  }
}
TS

echo "✅ Scheduler created"
