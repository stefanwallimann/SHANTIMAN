import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';

import { Permissions } from '../auth/decorators/permissions.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UpdatePlatformSettingsDto } from './dto/update-platform-settings.dto.js';
import { StudioRegistrationService } from './studio-registration.service.js';

@Controller('platform-settings')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles('SUPER_ADMIN')
@Permissions('settings.manage')
export class PlatformSettingsController {
  constructor(private readonly service: StudioRegistrationService) {}

  @Get()
  async find() {
    return { studioRegistrationEnabled: await this.service.isEnabled() };
  }

  @Patch()
  async update(@Body() dto: UpdatePlatformSettingsDto) {
    await this.service.setEnabled(dto.studioRegistrationEnabled);
    return this.find();
  }
}
