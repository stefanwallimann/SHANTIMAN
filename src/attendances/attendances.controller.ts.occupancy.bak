import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  AttendancesService,
} from './attendances.service.js';

import {
  CreateAttendanceDto,
} from './dto/create-attendance.dto.js';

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

@Controller('attendances')
@UseGuards(
  JwtAuthGuard,
  PermissionsGuard,
)
export class AttendancesController {
  constructor(
    private readonly service:
      AttendancesService,
  ) {}

  @Permissions('bookings.read')
  @Get()
  async findAll(
    @TenantId()
    tenantId: string,
  ) {
    return this.service.findByTenant(
      tenantId,
    );
  }

  @Permissions('bookings.create')
  @Post()
  async create(
    @Body()
    dto: CreateAttendanceDto,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.create(
      dto,
      tenantId,
    );
  }

  @Permissions('bookings.manage')
  @Patch(':id/check-in')
  async checkIn(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.checkIn(
      id,
      tenantId,
    );
  }

  @Permissions('bookings.manage')
  @Patch(':id/complete')
  async complete(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.complete(
      id,
      tenantId,
    );
  }


  @Permissions('bookings.read')
  @Get('usage/:membershipId')
  async getUsage(
    @Param('membershipId')
    membershipId: string,

    @TenantId()
    tenantId: string,
  ) {
    return {
      count:
        await this.service.getUsageCount(
          membershipId,
          tenantId,
          this.service.getCurrentMonthStart(),
        ),
    };
  }



  @Permissions(
    'bookings.read',
  )
  @Get(
    'stats/popular-courses',
  )
  async popularCourses(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getPopularCourses(
        tenantId,
      );
  }


}
