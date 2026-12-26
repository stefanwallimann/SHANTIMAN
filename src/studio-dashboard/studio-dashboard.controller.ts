import { Controller, Get, Req, UseGuards } from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { StudioDashboardService } from './studio-dashboard.service.js';

interface StudioRequest {
  user: { userId: string; roles: string[] };
}

/** Null for owners, who see all courses; staff see only their own. */
const ownCoursesOf = ({ user }: StudioRequest) =>
  user.roles.includes('BUSINESS_OWNER') ? null : user.userId;

@Controller('studio-dashboard')
@UseGuards(JwtAuthGuard, TenantContextGuard, RolesGuard)
@Roles('BUSINESS_OWNER', 'STAFF_MEMBER')
export class StudioDashboardController {
  constructor(private readonly service: StudioDashboardService) {}

  /** Figures of the whole studio are for owners only. */
  @Get('figures')
  @Roles('BUSINESS_OWNER')
  figures(@TenantId() tenantId: string) {
    return this.service.figures(tenantId);
  }

  @Get('today')
  today(@TenantId() tenantId: string, @Req() request: StudioRequest) {
    return this.service.today(tenantId, ownCoursesOf(request));
  }

  @Get('requests')
  openRequests(@TenantId() tenantId: string, @Req() request: StudioRequest) {
    return this.service.openRequests(tenantId, ownCoursesOf(request));
  }
}
