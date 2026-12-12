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
