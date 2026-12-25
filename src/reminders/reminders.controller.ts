import {
  Controller,
  Post,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';


import {
  RemindersService,
} from './reminders.service.js';

@Controller(
  'reminders',
)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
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
