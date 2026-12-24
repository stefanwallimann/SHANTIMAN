import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { UserId }
  from '../auth/decorators/user-id.decorator.js';

import { TenantId }
  from '../auth/decorators/tenant-id.decorator.js';

import { MemberPortalService }
  from './member-portal.service.js';

@Controller('me')
@UseGuards(JwtAuthGuard)
export class MemberPortalController {

  constructor(
    private readonly memberPortalService:
      MemberPortalService,
  ) {}

  @Get('studio')
  getStudio(@TenantId() tenantId: string) {
    return this.memberPortalService.getStudio(tenantId);
  }

  @Get('profile')
  getProfile(
    @UserId() userId: string,
  ) {
    return this.memberPortalService.getProfile(
      userId,
    );
  }

  @Get('memberships')
  getMemberships(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService.getMemberships(
      tenantId,
      userId,
    );
  }

  @Get('notifications')
  getNotifications(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService
      .getNotifications(
        tenantId,
        userId,
      );
  }


}
