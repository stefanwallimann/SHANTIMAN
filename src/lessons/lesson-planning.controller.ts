import {
  Body, Controller, Get, HttpCode, Param, Post, Put, UseGuards,
} from '@nestjs/common';

import { FindLessonConflictsDto } from './dto/find-lesson-conflicts.dto.js';
import { SetLessonTrainersDto } from './dto/set-lesson-trainers.dto.js';
import { LessonConflictsService } from './lesson-conflicts.service.js';
import { LessonTrainersService } from './lesson-trainers.service.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

@Controller('courses/:courseId')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class LessonPlanningController {
  constructor(
    private readonly trainers: LessonTrainersService,
    private readonly conflicts: LessonConflictsService,
  ) {}

  @Get('lesson-trainers')
  listTrainers(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
  ) {
    return this.trainers.list(tenantId, courseId, actorId);
  }

  @Put('lesson-trainers')
  @HttpCode(204)
  setTrainers(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
    @Body() dto: SetLessonTrainersDto,
  ) {
    return this.trainers.replace(
      tenantId, courseId, actorId, dto.lessonIds, dto.userIds,
    );
  }

  @Post('lesson-conflicts')
  @HttpCode(200)
  findConflicts(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
    @Body() dto: FindLessonConflictsDto,
  ) {
    return this.conflicts.find(tenantId, courseId, actorId, dto);
  }
}
