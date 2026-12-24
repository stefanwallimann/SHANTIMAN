import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../tenants/entities/tenant.entity.js';

import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { CourseSessionsService }
  from '../course-sessions/course-sessions.service.js';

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
    @InjectRepository(Tenant)
    private readonly tenantsRepository: Repository<Tenant>,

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

    private readonly courseSessionsService:
      CourseSessionsService,
  ) {}

  async getStudio(tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }

    const tenant = await this.tenantsRepository.findOne({
      where: {
        id: tenantId,
        isActive: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException('Studio not found');
    }

    return { name: tenant.name };
  }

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

  private async validateSession(
    sessionId: string,
    tenantId: string,
  ) {
    if (!sessionId || !tenantId) {
      throw new BadRequestException(
        'Missing session or tenant context',
      );
    }

    const session =
      await this.courseSessionsService.findOne(
        sessionId,
        tenantId,
      );

    if (!session) {
      throw new NotFoundException(
        'Session not found',
      );
    }

    return session;
  }

  async createBooking(
    dto: any,
    tenantId: string,
    userId: string,
  ) {
    await this.validateSession(
      dto?.sessionId,
      tenantId,
    );

    return this.bookingsService.create(
      dto,
      tenantId,
      userId,
    );
  }

  async cancelBooking(
    bookingId: string,
    tenantId: string,
    userId: string,
  ) {
    return this.bookingsService.cancelOwn(
      bookingId,
      tenantId,
      userId,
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
    dto: { sessionId: string },
    tenantId: string,
    userId: string,
  ) {
    await this.validateSession(
      dto?.sessionId,
      tenantId,
    );

    return this.waitlistsService.createOwn(
      dto.sessionId,
      tenantId,
      userId,
    );
  }

  async leaveWaitlist(
    id: string,
    tenantId: string,
    userId: string,
  ) {
    return this.waitlistsService.removeOwn(
      id,
      tenantId,
      userId,
    );
  }
}
