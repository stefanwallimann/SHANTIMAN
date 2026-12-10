import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import { MembershipsService }
  from './memberships.service.js';

import { CreateMembershipDto }
  from './dto/create-membership.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

import { TenantId }
  from '../auth/decorators/tenant-id.decorator.js';

@Controller('memberships')
@UseGuards(
  JwtAuthGuard,
  PermissionsGuard,
)
export class MembershipsController {
  constructor(
    private readonly service:
      MembershipsService,
  ) {}

  @Permissions('settings.manage')
  @Get()
  async findAll(
    @TenantId()
    tenantId: string,
  ) {
    return this.service.findByTenant(
      tenantId,
    );
  }

  @Permissions('settings.manage')
  @Get(':id')
  async findOne(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.findOne(
      id,
      tenantId,
    );
  }

  @Permissions('settings.manage')
  @Post()
  async create(
    @Body(
      new ValidationPipe({
        whitelist: true,
      }),
    )
    dto: CreateMembershipDto,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.create(
      dto,
      tenantId,
    );
  }
}
