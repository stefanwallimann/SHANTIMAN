import {
  Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, UseGuards,
} from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { StudioMembersService } from './studio-members.service.js';

/** Open to both owners; this right cannot be delegated to staff. */
@Controller('studio-members')
@UseGuards(JwtAuthGuard, TenantContextGuard, RolesGuard)
@Roles('BUSINESS_OWNER')
export class StudioMembersController {
  constructor(private readonly service: StudioMembersService) {}

  @Get()
  list(@TenantId() tenantId: string) {
    return this.service.findMembers(tenantId);
  }

  @Delete(':userId')
  @HttpCode(204)
  end(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.service.endMembership(tenantId, userId, actorId);
  }
}
