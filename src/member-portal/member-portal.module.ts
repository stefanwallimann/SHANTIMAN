import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tenant } from '../tenants/entities/tenant.entity.js';

import { UsersModule }
  from '../users/users.module.js';

import { MembershipsModule }
  from '../memberships/memberships.module.js';

import { NotificationsModule }
  from '../notifications/notifications.module.js';

import { MemberPortalController }
  from './member-portal.controller.js';

import { MemberPortalService }
  from './member-portal.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Tenant]),
    UsersModule,
    MembershipsModule,
    NotificationsModule,
  ],

  controllers: [
    MemberPortalController,
  ],

  providers: [
    MemberPortalService,
  ],
})
export class MemberPortalModule {}
