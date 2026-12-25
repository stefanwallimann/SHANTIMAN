import {
  Controller, Get, Post, Patch, Param, Body, UseGuards,
} from '@nestjs/common';

import { CourseEnrollmentService } from './course-enrollment.service.js';
import { RejectEnrollmentDto } from './dto/reject-enrollment.dto.js';
import { ManualEnrollmentDto } from './dto/manual-enrollment.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

@Controller('courses/:courseId/enrollments')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class CourseEnrollmentsController {
  constructor(private readonly service: CourseEnrollmentService) {}

  @Get()
  listParticipants(
    @TenantId() tenantId: string,
    @Param("courseId") courseId: string,
    @UserId() actorId: string,
  ) {
    return this.service.listCourseParticipants(tenantId, courseId, actorId);
  }

  @Get('candidates')
  listCandidates(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
  ) {
    return this.service.listCandidates(tenantId, courseId, actorId);
  }

  @Post()
  request(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() userId: string,
  ) {
    return this.service.requestEnrollment(tenantId, courseId, userId);
  }

  @Patch(':id/withdraw')
  async withdraw(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @UserId() userId: string,
  ) {
    await this.service.assertEnrollmentBelongsToCourse(tenantId, courseId, id);
    return this.service.withdrawEnrollment(tenantId, id, userId);
  }

  @Patch(':id/approve')
  async approve(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @UserId() actorId: string,
  ) {
    await this.service.assertEnrollmentBelongsToCourse(tenantId, courseId, id);
    return this.service.approveEnrollment(tenantId, id, actorId);
  }

  @Patch(':id/reject')
  async reject(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @UserId() actorId: string,
    @Body() dto: RejectEnrollmentDto,
  ) {
    await this.service.assertEnrollmentBelongsToCourse(tenantId, courseId, id);
    return this.service.rejectEnrollment(tenantId, id, actorId, dto.reason);
  }

  @Post('manual')
  addParticipant(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
    @Body() dto: ManualEnrollmentDto,
  ) {
    return this.service.addParticipant(
      tenantId, courseId, dto.userId, actorId, dto.allowOverbook ?? false,
    );
  }

  @Patch(':id/end')
  async end(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @UserId() actorId: string,
  ) {
    await this.service.assertEnrollmentBelongsToCourse(tenantId, courseId, id);
    return this.service.endEnrollment(tenantId, id, actorId);
  }
}
