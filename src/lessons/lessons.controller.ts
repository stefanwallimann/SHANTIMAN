import {
  Controller, Get, Post, Patch,
  Body, Param, UseGuards,
} from '@nestjs/common';

import { LessonsService } from './lessons.service.js';
import { CreateLessonDto } from './dto/create-lesson.dto.js';
import { UpdateLessonDto } from './dto/update-lesson.dto.js';
import { ChangeLessonStatusDto } from './dto/change-lesson-status.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

@Controller('courses/:courseId/lessons')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class LessonsController {
  constructor(private readonly service: LessonsService) {}

  @Post()
  create(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.service.create(tenantId, courseId, actorId, dto);
  }

  @Get()
  findAll(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
  ) {
    return this.service.findAll(tenantId, courseId);
  }

  @Get(':lessonId')
  findOne(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
  ) {
    return this.service.findOne(tenantId, courseId, lessonId);
  }

  @Patch(':lessonId')
  update(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @UserId() actorId: string,
    @Body() dto: UpdateLessonDto,
  ) {
    return this.service.update(
      tenantId, courseId, lessonId, actorId, dto,
    );
  }

  @Patch(":lessonId/status")
  changeStatus(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @UserId() actorId: string,
    @Body() dto: ChangeLessonStatusDto,
  ) {
    return this.service.changeStatus(
      tenantId, courseId, lessonId, actorId, dto.status,
    );
  }
}
