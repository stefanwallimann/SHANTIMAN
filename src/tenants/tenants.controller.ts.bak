import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

import { TenantsService } from './tenants.service.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

@Controller('tenants')
export class TenantsController {
  constructor(
    private readonly tenantsService: TenantsService,
  ) {}

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Get()
  async findAll() {
    return this.tenantsService.findAll();
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findOne(id);
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Get(':id/settings')
  async findSettings(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findSettings(id);
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Get(':id/locations')
  async findLocations(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findLocations(id);
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Get(':id/staff')
  async findStaff(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findStaff(id);
  }
}
