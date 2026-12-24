import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Role }
  from '../roles/entities/role.entity.js';

import { TenantUserRole }
  from '../tenants/entities/tenant-user-role.entity.js';

import { StudioRolesService }
  from './studio-roles.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Role,
      TenantUserRole,
    ]),
  ],

  providers: [
    StudioRolesService,
  ],

  exports: [
    StudioRolesService,
  ],
})
export class StudioRolesModule {}
