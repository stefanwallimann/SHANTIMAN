import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantLocation } from './entities/tenant-location.entity.js';
import { TenantStaff } from './entities/tenant-staff.entity.js';

import { TenantsController }
  from './tenants.controller.js';

import { TenantsService }
  from './tenants.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Tenant,
      TenantSettings,
      TenantLocation,
      TenantStaff,
    ]),
  ],

  controllers: [
    TenantsController,
  ],

  providers: [
    TenantsService,
  ],

  exports: [
    TenantsService,
  ],
})
export class TenantsModule {}

