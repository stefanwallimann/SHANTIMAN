#!/bin/bash

set -e

mkdir -p src/member-portal

cat > src/member-portal/member-portal.service.ts <<'SERVICE'
import { Injectable } from '@nestjs/common';

import { UsersService }
  from '../users/users.service.js';

import { MembershipsService }
  from '../memberships/memberships.service.js';

import { BookingsService }
  from '../bookings/bookings.service.js';

@Injectable()
export class MemberPortalService {

  constructor(
    private readonly usersService:
      UsersService,

    private readonly membershipsService:
      MembershipsService,

    private readonly bookingsService:
      BookingsService,
  ) {}

  async getProfile(
    userId: string,
  ) {
    return this.usersService.findById(
      userId,
    );
  }

  async getMemberships(
    tenantId: string,
    userId: string,
  ) {
    return this.membershipsService.findByUser(
      tenantId,
      userId,
    );
  }

  async getBookings(
    tenantId: string,
    userId: string,
  ) {
    return this.bookingsService.findByUser(
      tenantId,
      userId,
    );
  }
}
SERVICE

cat > src/member-portal/member-portal.controller.ts <<'CONTROLLER'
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

  @Get('bookings')
  getBookings(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService.getBookings(
      tenantId,
      userId,
    );
  }
}
CONTROLLER

cat > src/member-portal/member-portal.module.ts <<'MODULE'
import { Module } from '@nestjs/common';

import { UsersModule }
  from '../users/users.module.js';

import { MembershipsModule }
  from '../memberships/memberships.module.js';

import { BookingsModule }
  from '../bookings/bookings.module.js';

import { MemberPortalController }
  from './member-portal.controller.js';

import { MemberPortalService }
  from './member-portal.service.js';

@Module({
  imports: [
    UsersModule,
    MembershipsModule,
    BookingsModule,
  ],

  controllers: [
    MemberPortalController,
  ],

  providers: [
    MemberPortalService,
  ],
})
export class MemberPortalModule {}
MODULE

echo "✅ MemberPortalModule created"
