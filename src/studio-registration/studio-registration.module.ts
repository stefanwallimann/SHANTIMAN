import { Module } from '@nestjs/common';

import { TenantRegistrationLimiter } from '../tenant-registration/tenant-registration-limiter.service.js';
import { PlatformSettingsController } from './platform-settings.controller.js';
import { StudioRegistrationController } from './studio-registration.controller.js';
import { StudioRegistrationService } from './studio-registration.service.js';

@Module({
  controllers: [StudioRegistrationController, PlatformSettingsController],
  // Own instance: does not share its counters with the other registrations.
  providers: [StudioRegistrationService, TenantRegistrationLimiter],
})
export class StudioRegistrationModule {}
