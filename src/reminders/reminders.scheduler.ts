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

    await this.reminders
      .processExpiringMembershipsForAllTenants();
  }

  @Cron(
    CronExpression
      .EVERY_DAY_AT_1AM,
  )
  async processCreditReminders() {

    console.log(
      '[Reminder] Credit scan',
    );

    await this.reminders
      .processLowCreditsForAllTenants();
  }
}
