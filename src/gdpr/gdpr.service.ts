import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import {
  User,
} from '../users/entities/user.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';



import {
  Notification,
} from '../notifications/entities/notification.entity.js';

import {
  AuditLog,
} from '../audit/entities/audit-log.entity.js';

import {
  UsersService,
} from '../users/users.service.js';

import {
  AuditService,
} from '../audit/audit.service.js';

@Injectable()
export class GdprService {

  constructor(

    @InjectRepository(
      User,
    )
    private readonly usersRepository:
      Repository<User>,

    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      Notification,
    )
    private readonly notificationsRepository:
      Repository<Notification>,

    @InjectRepository(
      AuditLog,
    )
    private readonly auditLogsRepository:
      Repository<AuditLog>,

    private readonly usersService:
      UsersService,

    private readonly auditService:
      AuditService,
  ) {}

  async exportUserData(
    userId: string,
  ) {

    const profile =
      await this.usersRepository.findOne({
        where: {
          id: userId,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        'User not found',
      );
    }

    const memberships =
      await this.membershipsRepository.find({
        where: {
          userId,
        },
      });

    const notifications =
      await this.notificationsRepository.find({
        where: {
          userId,
        },
      });

    const auditLogs =
      await this.auditLogsRepository.find({
        where: {
          userId,
        },
      });

    const safeProfile =
      {
        ...profile,
      } as any;

    delete safeProfile.passwordHash;

    const details =
      await this.usersService.findDetails(userId);

    return {
      profile:
        safeProfile,

      details,

      memberships,



      notifications,

      auditLogs,
    };
  }


  async deleteMyAccount(
    userId: string,
  ) {

    await this.usersService
      .softDelete(
        userId,
      );

    await this.auditService.log({
      action:
        'USER_REQUESTED_DELETION',

      userId,

      resourceType:
        'User',

      resourceId:
        userId,
    });

    return {
      success: true,
    };
  }

}
