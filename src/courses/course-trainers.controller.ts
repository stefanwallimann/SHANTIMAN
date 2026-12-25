import {
  Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards,
} from '@nestjs/common';

import { CourseTrainersService } from './course-trainers.service.js';
import { CourseTrainerDto } from './dto/course-trainer.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

@Controller('courses/:courseId')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class CourseTrainersController {
  constructor(private readonly service: CourseTrainersService) {}

  @Get('trainers')
  list(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
  ) {
    return this.service.list(tenantId, courseId, actorId);
  }

  @Get('trainers/candidates')
  listCandidates(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
  ) {
    return this.service.listCandidates(tenantId, courseId, actorId);
  }

  @Post('trainers')
  add(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
    @Body() dto: CourseTrainerDto,
  ) {
    return this.service.add(tenantId, courseId, actorId, dto.userId);
  }

  @Delete('trainers/:userId')
  @HttpCode(204)
  remove(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @Param('userId') userId: string,
    @UserId() actorId: string,
  ) {
    return this.service.remove(tenantId, courseId, actorId, userId);
  }

  @Patch('responsibility')
  @HttpCode(204)
  transferResponsibility(
    @TenantId() tenantId: string,
    @Param('courseId') courseId: string,
    @UserId() actorId: string,
    @Body() dto: CourseTrainerDto,
  ) {
    return this.service.transferResponsibility(
      tenantId, courseId, actorId, dto.userId,
    );
  }
}
