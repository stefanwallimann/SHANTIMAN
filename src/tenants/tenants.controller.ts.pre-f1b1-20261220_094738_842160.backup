import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { TenantsService } from './tenants.service.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';
import { CreateTenantInvitationDto } from './dto/create-tenant-invitation.dto.js';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { UpdateTenantStatusDto } from './dto/update-tenant-status.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

import { RolesGuard }
  from '../auth/guards/roles.guard.js';

import { Roles }
  from '../auth/decorators/roles.decorator.js';

@Controller('tenants')
export class TenantsController {
  constructor(
    private readonly tenantsService: TenantsService,
    private readonly invitationService: TenantInvitationService,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Post('invitations')
  async createInvitation(
    @Body() dto: CreateTenantInvitationDto,
    @Req() req: { user?: { userId?: string } },
  ) {
    const userId = req.user?.userId;
    if (!userId) throw new UnauthorizedException();
    const result = await this.invitationService.create(dto, userId);
    return {
      tenantId: result.tenantId,
      invitationId: result.invitationId,
      onboardingStatus: 'INVITED',
      isActive: false,
      deliveryStatus: 'PENDING',
    };
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Post()
  async create(
    @Body()
    dto: CreateTenantDto,
  ) {
    return this.tenantsService.create(
      dto,
    );
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Get()
  async findAll() {
    return this.tenantsService.findAll();
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateTenantStatusDto,
  ) {
    return this.tenantsService.updateStatus(
      id,
      dto.isActive,
    );
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.tenantsService.update(id, dto);
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findOne(id);
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Get(':id/settings')
  async findSettings(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findSettings(id);
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Get(':id/locations')
  async findLocations(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findLocations(id);
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  )
  @Roles('SUPER_ADMIN')
  @Permissions('settings.manage')
  @Get(':id/staff')
  async findStaff(
    @Param('id') id: string,
  ) {
    return this.tenantsService.findStaff(id);
  }
}
