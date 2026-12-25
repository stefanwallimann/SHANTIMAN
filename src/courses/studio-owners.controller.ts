import {
  Body, Controller, Delete, Get, HttpCode, Patch, Post, UseGuards,
} from '@nestjs/common';

import { CourseResponsibilityService } from './course-responsibility.service.js';
import { StudioOwnerDto } from './dto/studio-owner.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

/** The service limits every change to the PRIMARY owner. */
@Controller('studio-owners')
@UseGuards(JwtAuthGuard, TenantContextGuard, RolesGuard)
@Roles('BUSINESS_OWNER')
export class StudioOwnersController {
  constructor(private readonly service: CourseResponsibilityService) {}

  @Get()
  list(@TenantId() tenantId: string) {
    return this.service.findOwners(tenantId);
  }

  @Post('secondary')
  @HttpCode(204)
  appointSecondary(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Body() dto: StudioOwnerDto,
  ) {
    return this.service.appointSecondaryOwner(tenantId, actorId, dto.userId);
  }

  @Delete('secondary')
  @HttpCode(204)
  removeSecondary(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
  ) {
    return this.service.removeSecondaryOwner(tenantId, actorId);
  }

  @Patch('primary')
  @HttpCode(204)
  transferPrimary(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Body() dto: StudioOwnerDto,
  ) {
    return this.service.transferPrimaryOwner(tenantId, actorId, dto.userId);
  }
}
