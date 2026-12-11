#!/bin/bash

cat > src/notifications/notifications.controller.ts <<'TS'
import {
  Controller,
  Get,
  Patch,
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
  UserId,
} from '../auth/decorators/user-id.decorator.js';

import {
  Permissions,
} from '../auth/decorators/permissions.decorator.js';

import {
  NotificationsService,
} from './notifications.service.js';

@Controller(
  'notifications',
)
@UseGuards(
  JwtAuthGuard,
  PermissionsGuard,
)
export class NotificationsController {

  constructor(
    private readonly service:
      NotificationsService,
  ) {}

  @Permissions(
    'bookings.read',
  )
  @Get('mine')
  async mine(

    @TenantId()
    tenantId: string,

    @UserId()
    userId: string,
  ) {
    return this.service.findForUser(
      tenantId,
      userId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Patch(':id/read')
  async read(

    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.markRead(
      id,
      tenantId,
    );
  }
}
TS

echo "✅ NotificationsController created"
