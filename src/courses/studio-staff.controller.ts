import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards,
} from '@nestjs/common';

import { CourseResponsibilityService } from './course-responsibility.service.js';
import { StudioOwnerDto } from './dto/studio-owner.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

/** Open to both owners; this right cannot be delegated to staff. */
@Controller('studio-staff')
@UseGuards(JwtAuthGuard, TenantContextGuard, RolesGuard)
@Roles('BUSINESS_OWNER')
export class StudioStaffController {
  constructor(private readonly service: CourseResponsibilityService) {}

  @Get()
  list(@TenantId() tenantId: string) {
    return this.service.findStaff(tenantId);
  }

  @Post()
  @HttpCode(204)
  appoint(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Body() dto: StudioOwnerDto,
  ) {
    return this.service.appointStaffMember(tenantId, actorId, dto.userId);
  }

  @Delete(':userId')
  @HttpCode(204)
  remove(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.service.removeStaffMemberFromStudio(tenantId, actorId, userId);
  }
}
