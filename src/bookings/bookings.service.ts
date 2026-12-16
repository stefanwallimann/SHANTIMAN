import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { Booking }
  from './entities/booking.entity.js';

import { Waitlist }
  from '../waitlists/entities/waitlist.entity.js';

import { CreateBookingDto }
  from './dto/create-booking.dto.js';

import {
  NotificationsService,
} from '../notifications/notifications.service.js';

import {
  NotificationType,
} from '../notifications/enums/notification-type.enum.js';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepository:
      Repository<Booking>,

    @InjectRepository(
      Waitlist,
    )
    private readonly waitlistRepository:
      Repository<Waitlist>,

    private readonly notificationsService:
      NotificationsService,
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



  async findByUser(
    tenantId: string,
    userId: string,
  ) {

    return this.bookingsRepository.find({
      where: {
        tenantId,
        userId,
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
    return this.cancelScoped(id, tenantId);
  }

  async cancelOwn(
    id: string,
    tenantId: string,
    userId: string,
  ) {
    if (!userId || !tenantId) {
      throw new Error('Missing authenticated context');
    }

    return this.cancelScoped(
      id,
      tenantId,
      userId,
    );
  }

  private async cancelScoped(
    id: string,
    tenantId: string,
    userId?: string,
  ) {
    const booking =
      await this.bookingsRepository.findOne({
        where: {
          id,
          tenantId,
          ...(userId ? { userId } : {}),
        },
      });

    if (!booking) {
      return null;
    }

    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date();

    await this.bookingsRepository.save(
      booking,
    );

    const promoted =
      await this.waitlistRepository.findOne({
        where: {
          tenantId,
          sessionId:
            booking.sessionId,
        },

        order: {
          position: 'ASC',
        },
      });

    if (!promoted) {
      return booking;
    }

    const promotedBooking =
      await this.bookingsRepository.save(
        this.bookingsRepository.create({
          tenantId,

          sessionId:
            promoted.sessionId,

          userId:
            promoted.userId,

          status:
            'BOOKED',

          bookedAt:
            new Date(),
        }),
      );

    await this.notificationsService
      .createNotification(

        tenantId,

        promoted.userId,

        NotificationType
          .WAITLIST_PROMOTED,

        'Waitlist Promotion',

        'You received a spot from the waitlist.',
      );

    await this.waitlistRepository.delete(
      promoted.id,
    );

    const remaining =
      await this.waitlistRepository.find({
        where: {
          tenantId,
          sessionId:
            booking.sessionId,
        },

        order: {
          position: 'ASC',
        },
      });

    let position = 1;

    for (
      const item
      of remaining
    ) {
      item.position =
        position++;

      await this.waitlistRepository.save(
        item,
      );
    }

    return booking;
  }
}
