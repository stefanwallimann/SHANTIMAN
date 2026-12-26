import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  MembershipProductsService,
} from './membership-products.service.js';

import {
  CreateMembershipProductDto,
} from './dto/create-membership-product.dto.js';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  TenantContextGuard,
} from '../auth/guards/tenant-context.guard.js';

import {
  PermissionsGuard,
} from '../auth/guards/permissions.guard.js';

import {
  Permissions,
} from '../auth/decorators/permissions.decorator.js';

import {
  TenantId,
} from '../auth/decorators/tenant-id.decorator.js';

@Controller(
  'membership-products',
)
export class MembershipProductsController {
  constructor(
    private readonly service:
      MembershipProductsService,
  ) {}

  @UseGuards(
    JwtAuthGuard,
    TenantContextGuard,
    PermissionsGuard,
  )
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

  @UseGuards(
    JwtAuthGuard,
    TenantContextGuard,
    PermissionsGuard,
  )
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

  @UseGuards(
    JwtAuthGuard,
    TenantContextGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Post()
  async create(
    @Body()
    dto: CreateMembershipProductDto,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.create(
      dto,
      tenantId,
    );
  }
}
