#!/bin/bash

mkdir -p src/reminders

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

@Controller('reminders')
export class RemindersController {

  constructor(
    private readonly service:
      RemindersService,
  ) {}

  @Post('expiring-memberships')
  async expiringMemberships(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .processExpiringMemberships(
        tenantId,
      );
  }

  @Post('low-credits')
  async lowCredits(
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

echo "✅ Reminder endpoints created"
