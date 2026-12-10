#!/bin/bash

cat > src/waitlists/waitlists.controller.ts <<'TS'
import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  PermissionsGuard,
} from '../auth/guards/permissions.guard.js';

import {
  TenantId,
} from '../auth/decorators/tenant-id.decorator.js';

import {
  Permissions,
} from '../auth/decorators/permissions.decorator.js';

import {
  WaitlistsService,
} from './waitlists.service.js';

@Controller('waitlists')
@UseGuards(
  JwtAuthGuard,
  PermissionsGuard,
)
export class WaitlistsController {

  constructor(
    private readonly service:
      WaitlistsService,
  ) {}

  @Permissions(
    'bookings.read',
  )
  @Get(
    'session/:sessionId',
  )
  async sessionWaitlist(
    @Param('sessionId')
    sessionId: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.findBySession(
      sessionId,
      tenantId,
    );
  }
}
TS

echo "✅ WaitlistsController created"
