import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put,
  UseGuards,
} from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { RemarksDto, StudioPersonDto } from './dto/studio-person.dto.js';
import { StudioMembersService } from './studio-members.service.js';
import { StudioPersonsService } from './studio-persons.service.js';

/** Open to both owners; this right cannot be delegated to staff. */
@Controller('studio-members')
@UseGuards(JwtAuthGuard, TenantContextGuard, RolesGuard)
@Roles('BUSINESS_OWNER')
export class StudioMembersController {
  constructor(
    private readonly service: StudioMembersService,
    private readonly persons: StudioPersonsService,
  ) {}

  @Get()
  list(@TenantId() tenantId: string) {
    return this.service.findMembers(tenantId);
  }

  /** Records a person without login. */
  @Post('persons')
  createPerson(@TenantId() tenantId: string, @Body() dto: StudioPersonDto) {
    return this.persons.create(tenantId, dto);
  }

  @Get('persons/:userId')
  findPerson(
    @TenantId() tenantId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.persons.findOne(tenantId, userId);
  }

  @Put('persons/:userId')
  @HttpCode(204)
  updatePerson(
    @TenantId() tenantId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: StudioPersonDto,
  ) {
    return this.persons.update(tenantId, userId, dto);
  }

  @Put(':userId/remarks')
  @HttpCode(204)
  updateRemarks(
    @TenantId() tenantId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { remarks }: RemarksDto,
  ) {
    return this.persons.updateRemarks(tenantId, userId, remarks ?? null);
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
