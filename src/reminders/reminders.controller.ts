import {
  Controller,
  Post,
} from '@nestjs/common';


import {
  RemindersService,
} from './reminders.service.js';

@Controller(
  'reminders',
)
export class RemindersController {

  constructor(
    private readonly service:
      RemindersService,
  ) {}

  @Post(
    'run-expiring',
  )
  async runExpiring() {
    return this.service
      .processExpiringMembershipsForAllTenants();
  }

  @Post(
    'run-low-credits',
  )
  async runLowCredits() {
    return this.service
      .processLowCreditsForAllTenants();
  }
}
