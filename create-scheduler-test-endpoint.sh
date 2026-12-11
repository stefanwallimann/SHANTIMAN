#!/bin/bash

cat > src/reminders/reminders.controller.ts <<'TS'
import {
  Controller,
  Post,
} from '@nestjs/common';

import {
  TenantId,
} from '../auth/decorators/tenant-id.decorator.js';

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
  async runExpiring(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .processExpiringMemberships(
        tenantId,
      );
  }

  @Post(
    'run-low-credits',
  )
  async runLowCredits(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .processLowCredits(
        tenantId,
      );
  }
}
TS

echo "✅ Reminder test endpoints created"
