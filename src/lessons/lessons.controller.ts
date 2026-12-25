import {
  Controller, Get, Post, Patch,
  Body, Param, UseGuards,
} from '@nestjs/common';

import { LessonsService } from './lessons.service.js';
import { LessonCheckinService } from './lesson-checkin.service.js';
import { LessonAttendanceService } from './lesson-attendance.service.js';
import { RecordLessonAttendanceDto } from './dto/record-lesson-attendance.dto.js';
import { CreateLessonDto } from './dto/create-lesson.dto.js';
import { UpdateLessonDto } from './dto/update-lesson.dto.js';
import { ChangeLessonStatusDto } from './dto/change-lesson-status.dto.js';
import { CreateWeeklySeriesDto } from './dto/create-weekly-series.dto.js';
import { UpdateLessonSeriesDto } from './dto/update-lesson-series.dto.js';
import { UpdateSelectedLessonsDto } from './dto/update-selected-lessons.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

@Controller('courses/:courseId/lessons')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class LessonsController {
  constructor(
    private readonly service: LessonsService,
    private readonly checkinService: LessonCheckinService,
    private readonly attendanceService: LessonAttendanceService,
  ) {}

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
    @UserId() actorId: string,
  ) {
    return this.service.findAll(tenantId, courseId, actorId);
  }

  @Get(':lessonId')
  findOne(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @UserId() actorId: string,
  ) {
    return this.service.findVisible(tenantId, courseId, lessonId, actorId);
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

  @Post("series")
  createWeeklySeries(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @UserId() actorId: string,
    @Body() dto: CreateWeeklySeriesDto,
  ) {
    const { count, ...lessonDto } = dto;
    return this.service.createWeeklySeries(
      tenantId, courseId, actorId, lessonDto, count,
    );
  }

  @Patch("series/:groupId")
  updateSeries(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @UserId() actorId: string,
    @Param("groupId") groupId: string,
    @Body() dto: UpdateLessonSeriesDto,
  ) {
    return this.service.updateSeries(
      tenantId, courseId, actorId, groupId, dto,
    );
  }

  @Patch("series/:groupId/release")
  releaseSeries(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @UserId() actorId: string,
    @Param("groupId") groupId: string,
  ) {
    return this.service.releaseSeries(tenantId, courseId, actorId, groupId);
  }

  @Patch("series/:groupId/selected")
  updateSelectedSeriesLessons(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @UserId() actorId: string,
    @Param("groupId") groupId: string,
    @Body() dto: UpdateSelectedLessonsDto,
  ) {
    const { lessonIds, ...changes } = dto;
    return this.service.updateSelectedSeriesLessons(
      tenantId, courseId, actorId, groupId, lessonIds, changes,
    );
  }

  @Get(":lessonId/checkins")
  async listLessonCheckins(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @UserId() actorId: string,
  ) {
    await this.attendanceService.assertCanRecordAttendance(
      tenantId, courseId, lessonId, actorId,
    );
    return this.checkinService.listLessonCheckins(
      tenantId, courseId, lessonId,
    );
  }

  @Post(":lessonId/checkin")
  checkIn(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @UserId() userId: string,
  ) {
    return this.checkinService.checkIn(tenantId, courseId, lessonId, userId);
  }

  @Post(":lessonId/checkin/withdraw")
  withdrawCheckin(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @UserId() userId: string,
  ) {
    return this.checkinService.withdrawCheckin(tenantId, courseId, lessonId, userId);
  }

  @Get(":lessonId/attendances")
  async listLessonAttendances(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @UserId() actorId: string,
  ) {
    await this.attendanceService.assertCanRecordAttendance(
      tenantId, courseId, lessonId, actorId,
    );
    return this.attendanceService.listLessonAttendances(
      tenantId, courseId, lessonId,
    );
  }

  @Post(":lessonId/attendance/:userId")
  recordAttendance(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @Param("userId") userId: string,
    @UserId() actorId: string,
    @Body() dto: RecordLessonAttendanceDto,
  ) {
    return this.attendanceService.recordAttendance(
      tenantId, courseId, lessonId, userId, actorId, dto.status,
    );
  }

  @Patch(":lessonId/attendance/:userId")
  correctAttendance(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @Param("userId") userId: string,
    @UserId() actorId: string,
    @Body() dto: RecordLessonAttendanceDto,
  ) {
    return this.attendanceService.correctAttendance(
      tenantId, courseId, lessonId, userId, actorId, dto.status,
    );
  }

  @Post(":lessonId/replacement")
  createReplacementLesson(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @Param("lessonId") lessonId: string,
    @UserId() actorId: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.service.createReplacementLesson(
      tenantId, courseId, lessonId, actorId, dto,
    );
  }
}
