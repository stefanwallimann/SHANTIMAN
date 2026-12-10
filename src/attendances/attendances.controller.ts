import {
  Body,
  Controller,
  Get,
  Param,
  Query,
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

    @Query('period')
    period: string = 'month',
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

    @Query('period')
    period: string = 'month',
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

    @Query('period')
    period: string = 'month',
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

    @Query('period')
    period: string = 'month',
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

    @Query('period')
    period: string = 'month',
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

    @Query('period')
    period: string = 'month',
  ) {
    return this.service
      .getPopularCourses(
        tenantId,
      );
  }




  @Permissions(
    'bookings.read',
  )
  @Get(
    'stats/occupancy',
  )
  async occupancy(
    @TenantId()
    tenantId: string,

    @Query('period')
    period: string = 'month',
  ) {
    return this.service
      .getOccupancyStats(
        tenantId,
      );
  }




  @Permissions(
    'bookings.read',
  )
  @Get(
    'stats/top-members',
  )
  async topMembers(
    @TenantId()
    tenantId: string,

    @Query('period')
    period: string = 'month',
  ) {
    return this.service
      .getTopMembers(
        tenantId,
        period,
      );
  }




  @Permissions('bookings.read')
  @Get('stats/credit-consumption')
  async creditConsumption(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getCreditConsumption(
        tenantId,
      );
  }

  @Permissions('bookings.read')
  @Get('stats/top-credit-consumers')
  async topCreditConsumers(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getTopCreditConsumers(
        tenantId,
      );
  }

  @Permissions('bookings.read')
  @Get('stats/membership-products')
  async membershipProducts(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getMembershipProductStats(
        tenantId,
      );
  }




  @Permissions(
    'bookings.manage',
  )
  @Patch(':id/no-show')
  async noShow(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.noShow(
      id,
      tenantId,
    );
  }




  @Permissions('bookings.read')
  @Get('stats/no-shows')
  async noShows(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getNoShowStats(
        tenantId,
      );
  }

  @Permissions('bookings.read')
  @Get('stats/top-no-shows')
  async topNoShows(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getTopNoShowMembers(
        tenantId,
      );
  }


}
