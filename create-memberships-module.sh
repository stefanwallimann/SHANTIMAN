#!/bin/bash

mkdir -p src/memberships/dto

#
# DTO
#

cat > src/memberships/dto/create-membership.dto.ts <<'EOT'
import {
  IsUUID,
  IsOptional,
  IsDateString,
} from 'class-validator';

export class CreateMembershipDto {
  @IsUUID()
  userId!: string;

  @IsUUID()
  membershipProductId!: string;

  @IsDateString()
  startsAt!: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
EOT

#
# SERVICE
#

cat > src/memberships/memberships.service.ts <<'EOT'
import { Injectable } from '@nestjs/common';

import { InjectRepository }
  from '@nestjs/typeorm';

import { Repository }
  from 'typeorm';

import { Membership }
  from './entities/membership.entity.js';

import { CreateMembershipDto }
  from './dto/create-membership.dto.js';

@Injectable()
export class MembershipsService {
  constructor(
    @InjectRepository(
      Membership,
    )
    private readonly repository:
      Repository<Membership>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.repository.find({
      where: {
        tenantId,
      },
      order: {
        createdAt: 'DESC',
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
    dto: CreateMembershipDto,
    tenantId: string,
  ) {
    const membership =
      this.repository.create({
        tenantId,

        userId:
          dto.userId,

        membershipProductId:
          dto.membershipProductId,

        startsAt:
          new Date(dto.startsAt),

        expiresAt:
          dto.expiresAt
            ? new Date(dto.expiresAt)
            : null,

        status: 'ACTIVE',
      });

    return this.repository.save(
      membership,
    );
  }
}
EOT

#
# CONTROLLER
#

cat > src/memberships/memberships.controller.ts <<'EOT'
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
EOT

#
# MODULE
#

cat > src/memberships/memberships.module.ts <<'EOT'
import { Module } from '@nestjs/common';

import { TypeOrmModule }
  from '@nestjs/typeorm';

import { Membership }
  from './entities/membership.entity.js';

import { MembershipsController }
  from './memberships.controller.js';

import { MembershipsService }
  from './memberships.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Membership,
    ]),
  ],

  controllers: [
    MembershipsController,
  ],

  providers: [
    MembershipsService,
  ],

  exports: [
    MembershipsService,
  ],
})
export class MembershipsModule {}
EOT

echo ""
echo "✅ MembershipsModule created"
echo ""
