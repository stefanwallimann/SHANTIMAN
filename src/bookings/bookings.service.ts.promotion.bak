import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { Booking }
  from './entities/booking.entity.js';

import { CreateBookingDto }
  from './dto/create-booking.dto.js';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepository:
      Repository<Booking>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.bookingsRepository.find({
      where: {
        tenantId,
      },
      order: {
        bookedAt: 'DESC',
      },
    });
  }

  async findOne(
    id: string,
    tenantId: string,
  ) {
    return this.bookingsRepository.findOne({
      where: {
        id,
        tenantId,
      },
    });
  }

  async create(
    dto: CreateBookingDto,
    tenantId: string,
    userId: string,
  ) {
    const booking =
      this.bookingsRepository.create({
        ...dto,

        tenantId,

        userId,

        status: 'BOOKED',

        bookedAt: new Date(),
      });

    return this.bookingsRepository.save(
      booking,
    );
  }

  async cancel(
    id: string,
    tenantId: string,
  ) {
    const booking =
      await this.bookingsRepository.findOne({
        where: {
          id,
          tenantId,
        },
      });

    if (!booking) {
      return null;
    }

    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date();

    return this.bookingsRepository.save(
      booking,
    );
  }
}
