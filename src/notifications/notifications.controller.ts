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
  @Get('stats')
  async stats(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getStats(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('recent')
  async recent(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getRecent(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('pending')
  async pending(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getPending(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('failed')
  async failed(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getFailed(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('by-type')
  async byType(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getByType(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Patch('process')
  async processNotifications(

    @TenantId()
    tenantId: string,
  ) {

    return this.service
      .processPendingNotifications(
        tenantId,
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
