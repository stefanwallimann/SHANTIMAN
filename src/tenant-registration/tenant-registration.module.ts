import { Module } from '@nestjs/common';
import { TenantRegistrationController } from './tenant-registration.controller.js';
import { TenantRegistrationLimiter } from './tenant-registration-limiter.service.js';
import { TenantRegistrationService } from './tenant-registration.service.js';

@Module({
  controllers: [TenantRegistrationController],
  providers: [TenantRegistrationService, TenantRegistrationLimiter],
})
export class TenantRegistrationModule {}
