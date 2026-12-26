import {
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';

import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Everyone reads and marks only their own notifications, of all studios and
 * without a studio session too.
 */
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class MyNotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('mine')
  mine(@UserId() userId: string, @TenantId() tenantId: string | null) {
    return this.service.findMine(userId, tenantId);
  }

  @Get('mine/unread-count')
  async unreadCount(@UserId() userId: string) {
    return { count: await this.service.countUnread(userId) };
  }

  @Patch('mine/read')
  @HttpCode(204)
  async readAll(@UserId() userId: string) {
    await this.service.markAllRead(userId);
  }

  @Patch(':id/read')
  async read(
    @Param('id', ParseUUIDPipe) id: string,
    @UserId() userId: string,
  ) {
    const notification = await this.service.markRead(id, userId);
    if (!notification) throw new NotFoundException('Notification not found');
    return notification;
  }
}

/** The studio-wide views are for the BUSINESS_OWNER. */
@Controller('notifications')
@UseGuards(JwtAuthGuard, TenantContextGuard, RolesGuard)
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Roles('BUSINESS_OWNER')
  @Get('stats')
  stats(@TenantId() tenantId: string) {
    return this.service.getStats(tenantId);
  }

  @Roles('BUSINESS_OWNER')
  @Get('recent')
  recent(@TenantId() tenantId: string) {
    return this.service.getRecent(tenantId);
  }

  @Roles('BUSINESS_OWNER')
  @Get('pending')
  pending(@TenantId() tenantId: string) {
    return this.service.getPending(tenantId);
  }

  @Roles('BUSINESS_OWNER')
  @Get('failed')
  failed(@TenantId() tenantId: string) {
    return this.service.getFailed(tenantId);
  }

  @Roles('BUSINESS_OWNER')
  @Get('by-type')
  byType(@TenantId() tenantId: string) {
    return this.service.getByType(tenantId);
  }

  @Roles('BUSINESS_OWNER')
  @Patch('process')
  processNotifications(@TenantId() tenantId: string) {
    return this.service.processPendingNotifications(tenantId);
  }
}
