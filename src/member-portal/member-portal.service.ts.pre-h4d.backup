import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../tenants/entities/tenant.entity.js';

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

    private readonly usersService:
      UsersService,

    private readonly membershipsService:
      MembershipsService,

    private readonly notificationsService:
      NotificationsService,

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
