import { InvitationCryptoService } from './invitation-crypto.service.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { Module } from '@nestjs/common';

import { RolesGuard }
  from '../auth/guards/roles.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { TypeOrmModule } from '@nestjs/typeorm';

import { UsersModule } from '../users/users.module.js';

import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantLocation } from './entities/tenant-location.entity.js';
import { TenantStaff } from './entities/tenant-staff.entity.js';

import { TenantUser } from './entities/tenant-user.entity.js';
import { TenantUserRole } from './entities/tenant-user-role.entity.js';

import { Role } from '../roles/entities/role.entity.js';

import { TenantsController }
  from './tenants.controller.js';

import { TenantsService }
  from './tenants.service.js';

import { TenantInvitationService } from './tenant-invitation.service.js';

@Module({
  imports: [
    UsersModule,

    TypeOrmModule.forFeature([
      Tenant,
      TenantSettings,
      TenantLocation,
      TenantStaff,

      TenantUser,
      TenantUserRole,
      TenantInvitation,
      InvitationDeliveryOutbox,

      Role,
    ]),
  ],

  controllers: [
    TenantsController,
  ],

  providers: [
    TenantsService,
    TenantInvitationService,
    InvitationCryptoService,
    RolesGuard,
    PermissionsGuard,
  ],

  exports: [
    TenantsService,
  ],
})
export class TenantsModule {}
