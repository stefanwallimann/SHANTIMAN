import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { Request } from 'express';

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

import { AuthUser }
  from '../auth/interfaces/auth-user.interface.js';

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
    @Req() req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.bookingsService.findByTenant(
      user.tenantId,
    );
  }

  @Permissions('bookings.read')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.bookingsService.findOne(
      id,
      user.tenantId,
    );
  }

  @Permissions('bookings.create')
  @Post()
  async create(
    @Body()
    dto: CreateBookingDto,

    @Req()
    req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.bookingsService.create(
      dto,
      user.tenantId,
    );
  }

  @Permissions('bookings.cancel')
  @Patch(':id/cancel')
  async cancel(
    @Param('id') id: string,

    @Req()
    req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.bookingsService.cancel(
      id,
      user.tenantId,
    );
  }
}
