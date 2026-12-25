import {
  Controller, Get, Post, Patch,
  Body, Param, UseGuards,
} from '@nestjs/common';

import { CoursesService } from './courses.service.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';
import { ChangeCourseStatusDto } from './dto/change-course-status.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

@Controller('courses')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class CoursesController {
  constructor(private readonly service: CoursesService) {}

  @Post()
  create(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Body() dto: CreateCourseDto,
  ) {
    return this.service.create(tenantId, actorId, dto);
  }

  @Get()
  findAll(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
  ) {
    return this.service.findAll(tenantId, actorId);
  }

  /** Must stay above ':courseId'. */
  @Get('managed')
  findManaged(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
  ) {
    return this.service.findManaged(tenantId, actorId);
  }

  @Get(':courseId')
  findOne(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
  ) {
    return this.service.findVisible(tenantId, courseId, actorId);
  }

  @Patch(':courseId')
  update(
    @TenantId() tenantId: string,
    @UserId() actorId: string,
    @Param('courseId') courseId: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.service.update(tenantId, courseId, actorId, dto);
  }

  @Patch(":courseId/status")
  changeStatus(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @UserId() actorId: string,
    @Body() dto: ChangeCourseStatusDto,
  ) {
    return this.service.changeStatus(
      tenantId, courseId, actorId, dto.status,
    );
  }
}
