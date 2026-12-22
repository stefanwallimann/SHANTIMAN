import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import { MembershipsService }
  from './memberships.service.js';

import { CreateMembershipDto }
  from './dto/create-membership.dto.js';

import {
  AdjustMembershipCreditsDto,
} from './dto/adjust-membership-credits.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { TenantContextGuard }
  from '../auth/guards/tenant-context.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

import { TenantId }
  from '../auth/decorators/tenant-id.decorator.js';

@Controller('memberships')
@UseGuards(
  JwtAuthGuard,
  TenantContextGuard,
  PermissionsGuard,
)
export class MembershipsController {
  constructor(
    private readonly service:
      MembershipsService,
  ) {}

  @Permissions('memberships.read')
  @Get()
  async findAll(
    @TenantId()
    tenantId: string,
  ) {
    return this.service.findByTenant(
      tenantId,
    );
  }



  @Get('me')
  async findMyMemberships(
    @Req() req: any,
  ) {
    return this.service.findByUser(
      req.user.tenantId,
      req.user.userId,
    );
  }

  @Get('me/transactions')
  async findMyTransactions(
    @Req() req: any,
  ) {

    const memberships =
      await this.service.findByUser(
        req.user.tenantId,
        req.user.userId,
      );

    if (!memberships.length) {
      return [];
    }

    return this.service.findTransactions(
      memberships[0].id,
      req.user.tenantId,
    );
  }

  @Permissions('memberships.transactions.read')
  @Get(':id/transactions')
  async findTransactions(

    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {

    return this.service.findTransactions(
      id,
      tenantId,
    );
  }


  @Permissions('memberships.read')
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


  @Permissions('memberships.adjust_credits')
  @Post(':id/adjust-credits')
  async adjustCredits(

    @Param('id')
    id: string,

    @Body(
      new ValidationPipe({
        whitelist: true,
      }),
    )
    dto:
      AdjustMembershipCreditsDto,

    @TenantId()
    tenantId: string,
  ) {

    return this.service.adjustCredits(
      id,
      tenantId,
      dto.creditsChange,
      dto.reason,
    );
  }


  @Permissions('memberships.create')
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
