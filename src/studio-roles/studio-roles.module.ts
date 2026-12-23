import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Role }
  from '../roles/entities/role.entity.js';

import { Permission }
  from '../permissions/entities/permission.entity.js';

import { TenantUserRole }
  from '../tenants/entities/tenant-user-role.entity.js';

import { StudioRolesController } from './studio-roles.controller.js';
import { StudioRolesService }
  from './studio-roles.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Role,
      TenantUserRole,
      Permission,
    ]),
  ],

  controllers: [StudioRolesController],

  providers: [
    StudioRolesService,
  ],

  exports: [
    StudioRolesService,
  ],
})
export class StudioRolesModule {}
