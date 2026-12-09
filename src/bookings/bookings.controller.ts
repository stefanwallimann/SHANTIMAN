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
  async findAll() {
    return this.bookingsService.findAll();
  }

  @Permissions('bookings.read')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
  ) {
    return this.bookingsService.findOne(id);
  }

  @Permissions('bookings.create')
  @Post()
  async create(
    @Body()
    createBookingDto: CreateBookingDto,
  ) {
    return this.bookingsService.create(
      createBookingDto,
    );
  }

  @Permissions('bookings.cancel')
  @Patch(':id/cancel')
  async cancel(
    @Param('id') id: string,
  ) {
    return this.bookingsService.cancel(id);
  }
}
