import {
  Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Put, UseGuards,
} from '@nestjs/common';

import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { LessonTrainerAttendanceService } from './lesson-trainer-attendance.service.js';

@Controller('courses/:courseId/lessons/:lessonId/trainer-attendances')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class LessonTrainerAttendanceController {
  constructor(private readonly service: LessonTrainerAttendanceService) {}

  @Get()
  list(
    @TenantId() tenantId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @UserId() actorId: string,
  ) {
    return this.service.list(tenantId, courseId, lessonId, actorId);
  }

  @Put(':userId')
  @HttpCode(204)
  markPresent(
    @TenantId() tenantId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @UserId() actorId: string,
  ) {
    return this.service.markPresent(
      tenantId, courseId, lessonId, userId, actorId,
    );
  }

  @Delete(':userId')
  @HttpCode(204)
  removePresence(
    @TenantId() tenantId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @UserId() actorId: string,
  ) {
    return this.service.removePresence(
      tenantId, courseId, lessonId, userId, actorId,
    );
  }
}
