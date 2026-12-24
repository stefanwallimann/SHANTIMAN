import {
  Controller,
  Get,
  UseGuards,
  Post,
  Delete,
  Body,
  Param,
} from '@nestjs/common';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { UserId }
  from '../auth/decorators/user-id.decorator.js';

import { TenantId }
  from '../auth/decorators/tenant-id.decorator.js';

import { MemberPortalService }
  from './member-portal.service.js';

import { CreateBookingDto }
  from '../bookings/dto/create-booking.dto.js';

import { CreateWaitlistDto }
  from '../waitlists/dto/create-waitlist.dto.js';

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

  @Get('attendances')
  getAttendances(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService
      .getAttendances(
        tenantId,
        userId,
      );
  }

  @Post('bookings')
  createBooking(
    @Body()
    dto: CreateBookingDto,

    @TenantId()
    tenantId: string,

    @UserId()
    userId: string,
  ) {
    return this.memberPortalService
      .createBooking(
        dto,
        tenantId,
        userId,
      );
  }

  @Delete('bookings/:id')
  cancelBooking(
    @Param('id')
    bookingId: string,

    @TenantId()
    tenantId: string,

    @UserId()
    userId: string,
  ) {
    return this.memberPortalService
      .cancelBooking(
        bookingId,
        tenantId,
        userId,
      );
  }

  @Get('waitlist')
  getWaitlist(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService
      .getWaitlist(
        tenantId,
        userId,
      );
  }

  @Post('waitlist')
  joinWaitlist(
    @Body()
    dto: CreateWaitlistDto,

    @TenantId()
    tenantId: string,

    @UserId()
    userId: string,
  ) {
    return this.memberPortalService
      .joinWaitlist(
        dto,
        tenantId,
        userId,
      );
  }

  @Delete('waitlist/:id')
  leaveWaitlist(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,

    @UserId()
    userId: string,
  ) {
    return this.memberPortalService
      .leaveWaitlist(
        id,
        tenantId,
        userId,
      );
  }
}
