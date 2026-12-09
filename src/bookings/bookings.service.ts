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

  async findAll() {
    return this.bookingsRepository.find({
      order: {
        bookedAt: 'DESC',
      },
    });
  }

  async findOne(id: string) {
    return this.bookingsRepository.findOne({
      where: {
        id,
      },
    });
  }

  async create(
    createBookingDto: CreateBookingDto,
  ) {
    const booking =
      this.bookingsRepository.create({
        ...createBookingDto,
        status: 'BOOKED',
        bookedAt: new Date(),
      });

    return this.bookingsRepository.save(
      booking,
    );
  }

  async cancel(id: string) {
    const booking =
      await this.bookingsRepository.findOne({
        where: { id },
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
