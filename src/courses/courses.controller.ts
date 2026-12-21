import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Patch,
  UseGuards,
} from '@nestjs/common';

import { CoursesService }
  from './courses.service.js';

import { CreateCourseDto }
  from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

import { TenantId }
  from '../auth/decorators/tenant-id.decorator.js';

import { UserId }
  from '../auth/decorators/user-id.decorator.js';

@Controller('courses')
export class CoursesController {
  constructor(
    private readonly coursesService:
      CoursesService,
  ) {}

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get()
  async findAll(
    @TenantId()
    tenantId: string,
  ) {
    return this.coursesService.findByTenant(
      tenantId,
    );
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get(':id')
  async findOne(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.coursesService.findOne(
      id,
      tenantId,
    );
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('courses.update')
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @TenantId() tenantId: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.coursesService.update(id, tenantId, dto);
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.create')
  @Post()
  async create(
    @Body()
    createCourseDto:
      CreateCourseDto,

    @TenantId()
    tenantId: string,

    @UserId()
    actorUserId: string,
  ) {
    return this.coursesService.create(
      createCourseDto,
      tenantId,
      actorUserId,
    );
  }
}
