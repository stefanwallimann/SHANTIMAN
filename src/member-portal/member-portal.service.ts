import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import { LessonCheckin } from '../lessons/entities/lesson-checkin.entity.js';
import { LessonAttendance } from '../lessons/entities/lesson-attendance.entity.js';

import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { UsersService }
  from '../users/users.service.js';

import { MembershipsService }
  from '../memberships/memberships.service.js';

import { NotificationsService }
  from '../notifications/notifications.service.js';

@Injectable()
export class MemberPortalService {

  constructor(
    @InjectRepository(Tenant)
    private readonly tenantsRepository: Repository<Tenant>,
    @InjectRepository(CourseEnrollment)
    private readonly enrollments: Repository<CourseEnrollment>,
    @InjectRepository(LessonCheckin)
    private readonly checkins: Repository<LessonCheckin>,
    @InjectRepository(LessonAttendance)
    private readonly attendances: Repository<LessonAttendance>,

    private readonly usersService:
      UsersService,

    private readonly membershipsService:
      MembershipsService,

    private readonly notificationsService:
      NotificationsService,

  ) {}

  async getCourseEnrollments(tenantId: string, userId: string) {
    return this.enrollments.find({ where: { tenantId, userId } });
  }

  async getLessonCheckins(tenantId: string, userId: string) {
    return this.checkins.find({ where: { tenantId, userId } });
  }

  async getLessonAttendances(tenantId: string, userId: string) {
    return this.attendances.find({ where: { tenantId, userId } });
  }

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














}
