import {
  Controller, Get, Post, Patch, Delete,
  Put, Body, Param, UseGuards,
} from '@nestjs/common';

import { StudioRolesService }
  from './studio-roles.service.js';

import { CreateStudioRoleDto }
  from './dto/create-studio-role.dto.js';

import { UpdateStudioRoleDto }
  from './dto/update-studio-role.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { TenantContextGuard }
  from '../auth/guards/tenant-context.guard.js';

import { RolesGuard }
  from '../auth/guards/roles.guard.js';

import { Roles }
  from '../auth/decorators/roles.decorator.js';

import { TenantId }
  from '../auth/decorators/tenant-id.decorator.js';

import { UserId }
  from '../auth/decorators/user-id.decorator.js';

@Controller('studio-roles')
@UseGuards(JwtAuthGuard, TenantContextGuard, RolesGuard)
@Roles('BUSINESS_OWNER')
export class StudioRolesController {
  constructor(
    private readonly service: StudioRolesService,
  ) {}

  @Get()
  findAll(@TenantId() tenantId: string, @UserId() actorId: string) {
    return this.service.findAll(tenantId, actorId);
  }

  @Post()
  create(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Body() dto: CreateStudioRoleDto,
  ) {
    return this.service.create(tenantId, actorId, dto);
  }

  @Get(':roleId')
  findOne(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.service.findOne(tenantId, actorId, roleId);
  }

  @Patch(':roleId')
  update(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('roleId') roleId: string,
    @Body() dto: UpdateStudioRoleDto,
  ) {
    return this.service.update(tenantId, actorId, roleId, dto);
  }

  @Delete(':roleId')
  remove(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.service.remove(tenantId, actorId, roleId);
  }

  @Get(':roleId/permissions')
  getPermissions(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.service.getPermissions(tenantId, actorId, roleId);
  }

  @Put(':roleId/permissions')
  setPermissions(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('roleId') roleId: string,
    @Body() body: { permissionIds: string[] },
  ) {
    return this.service.setPermissions(
      tenantId,
      actorId,
      roleId,
      body.permissionIds,
    );
  }

  @Get('users/:userId')
  getAssignedRoles(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('userId') targetUserId: string,
  ) {
    return this.service.getAssignedRoles(
      tenantId,
      actorId,
      targetUserId,
    );
  }

  @Post('users/:userId/:roleId')
  assignRole(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('userId') targetUserId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.service.assignRole(
      tenantId,
      actorId,
      targetUserId,
      roleId,
    );
  }

  @Delete('users/:userId/:roleId')
  revokeRole(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('userId') targetUserId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.service.revokeRole(
      tenantId,
      actorId,
      targetUserId,
      roleId,
    );
  }
}
