import { Injectable } from '@nestjs/common';

import { UsersService }
  from '../users/users.service.js';

import { MembershipsService }
  from '../memberships/memberships.service.js';

import { BookingsService }
  from '../bookings/bookings.service.js';

import { NotificationsService }
  from '../notifications/notifications.service.js';

import { AttendancesService }
  from '../attendances/attendances.service.js';

import { WaitlistsService }
  from '../waitlists/waitlists.service.js';

@Injectable()
export class MemberPortalService {

  constructor(
    private readonly usersService:
      UsersService,

    private readonly membershipsService:
      MembershipsService,

    private readonly bookingsService:
      BookingsService,

    private readonly notificationsService:
      NotificationsService,

    private readonly attendancesService:
      AttendancesService,

    private readonly waitlistsService:
      WaitlistsService,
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

  async getNotifications(
    tenantId: string,
    userId: string,
  ) {
    return this.notificationsService
      .findForUser(
        tenantId,
        userId,
      );
  }

  async getAttendances(
    tenantId: string,
    userId: string,
  ) {
    return this.attendancesService
      .findByUser(
        tenantId,
        userId,
      );
  }

  async createBooking(
    dto: any,
    tenantId: string,
    userId: string,
  ) {
    return this.bookingsService.create(
      dto,
      tenantId,
      userId,
    );
  }

  async cancelBooking(
    bookingId: string,
    tenantId: string,
  ) {
    return this.bookingsService.cancel(
      bookingId,
      tenantId,
    );
  }

  async getWaitlist(
    tenantId: string,
    userId: string,
  ) {
    return this.waitlistsService.findByUser(
      tenantId,
      userId,
    );
  }

  async joinWaitlist(
    dto: any,
    tenantId: string,
  ) {
    return this.waitlistsService.create(
      dto,
      tenantId,
    );
  }

  async leaveWaitlist(
    id: string,
    tenantId: string,
  ) {
    return this.waitlistsService.remove(
      id,
      tenantId,
    );
  }
}
