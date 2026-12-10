#!/bin/bash

mkdir -p src/membership-products/dto

cat > src/membership-products/dto/create-membership-product.dto.ts <<'EOT'
export class CreateMembershipProductDto {
  name!: string;

  type!: string;

  credits?: number;

  usageLimit?: number;

  usagePeriod?: string;

  validityDays?: number;

  price!: number;

  currency!: string;

  description?: string;
}
EOT

cat > src/membership-products/membership-products.service.ts <<'EOT'
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { MembershipProduct }
  from '../memberships/entities/membership-product.entity.js';

import { CreateMembershipProductDto }
  from './dto/create-membership-product.dto.js';

@Injectable()
export class MembershipProductsService {
  constructor(
    @InjectRepository(
      MembershipProduct,
    )
    private readonly repository:
      Repository<MembershipProduct>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.repository.find({
      where: {
        tenantId,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async findOne(
    id: string,
    tenantId: string,
  ) {
    return this.repository.findOne({
      where: {
        id,
        tenantId,
      },
    });
  }

  async create(
    dto: CreateMembershipProductDto,
    tenantId: string,
  ) {
    const entity =
      this.repository.create({
        ...dto,
        tenantId,
      });

    return this.repository.save(
      entity,
    );
  }
}
EOT

cat > src/membership-products/membership-products.controller.ts <<'EOT'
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
EOT

cat > src/membership-products/membership-products.module.ts <<'EOT'
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { MembershipProduct }
  from '../memberships/entities/membership-product.entity.js';

import {
  MembershipProductsController,
} from './membership-products.controller.js';

import {
  MembershipProductsService,
} from './membership-products.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MembershipProduct,
    ]),
  ],

  controllers: [
    MembershipProductsController,
  ],

  providers: [
    MembershipProductsService,
  ],

  exports: [
    MembershipProductsService,
  ],
})
export class MembershipProductsModule {}
EOT

echo ""
echo "✅ MembershipProductsModule created"
echo ""
