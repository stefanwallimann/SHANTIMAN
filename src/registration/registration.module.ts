import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module.js';
import { TenantRegistrationLimiter } from '../tenant-registration/tenant-registration-limiter.service.js';
import { UsersModule } from '../users/users.module.js';
import { RegistrationController } from './registration.controller.js';
import { RegistrationService } from './registration.service.js';

@Module({
  imports: [UsersModule, AuditModule],
  controllers: [RegistrationController],
  // Own instance: does not share its counters with the studio registration.
  providers: [RegistrationService, TenantRegistrationLimiter],
})
export class RegistrationModule {}
