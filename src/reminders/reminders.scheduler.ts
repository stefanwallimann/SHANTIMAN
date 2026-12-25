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

import { loggableError } from '../common/safe-logging.js';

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

    const start = Date.now();

    console.log(
      '[Reminder] Expiration scan started',
    );

    try {

      const result =
        await this.reminders
          .processExpiringMembershipsForAllTenants();

      console.log(
        '[Reminder] Expiration finished',
        result,
      );

    } catch (error) {

      console.error(
        '[Reminder] Expiration failed',
        loggableError(error),
      );
    }
  }

  @Cron(
    CronExpression
      .EVERY_DAY_AT_1AM,
  )
  async processCreditReminders() {

    const start = Date.now();

    console.log(
      '[Reminder] Credit scan started',
    );

    try {

      const result =
        await this.reminders
          .processLowCreditsForAllTenants();

      console.log(
        '[Reminder] Credit scan finished',
        result,
      );

    } catch (error) {

      console.error(
        '[Reminder] Credit scan failed',
        loggableError(error),
      );
    }
  }
}
