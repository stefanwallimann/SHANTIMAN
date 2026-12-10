import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { BookingsService }
  from './bookings.service.js';

import { CreateBookingDto }
  from './dto/create-booking.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

import { TenantId }
  from '../auth/decorators/tenant-id.decorator.js';

import { UserId }
  from '../auth/decorators/user-id.decorator.js';

@Controller('bookings')
@UseGuards(
  JwtAuthGuard,
  PermissionsGuard,
)
export class BookingsController {
  constructor(
    private readonly bookingsService:
      BookingsService,
  ) {}

  @Permissions('bookings.read')
  @Get()
  async findAll(
    @TenantId()
    tenantId: string,
  ) {
    return this.bookingsService.findByTenant(
      tenantId,
    );
  }

  @Permissions('bookings.read')
  @Get(':id')
  async findOne(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.bookingsService.findOne(
      id,
      tenantId,
    );
  }

  @Permissions('bookings.create')
  @Post()
  async create(
    @Body()
    dto: CreateBookingDto,

    @TenantId()
    tenantId: string,

    @UserId()
    userId: string,
  ) {
    return this.bookingsService.create(
      dto,
      tenantId,
      userId,
    );
  }

  @Permissions('bookings.cancel')
  @Patch(':id/cancel')
  async cancel(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.bookingsService.cancel(
      id,
      tenantId,
    );
  }
}
