import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Booking }
  from './entities/booking.entity.js';

import { Waitlist }
  from '../waitlists/entities/waitlist.entity.js';

import {
  NotificationsModule,
} from '../notifications/notifications.module.js';

import { BookingsController }
  from './bookings.controller.js';

import { BookingsService }
  from './bookings.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Booking,
      Waitlist,
    ]),

    NotificationsModule,
  ],

  controllers: [
    BookingsController,
  ],

  providers: [
    BookingsService,
  ],

  exports: [
    BookingsService,
  ],
})
export class BookingsModule {}
