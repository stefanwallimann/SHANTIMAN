import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  CourseSessionsService,
} from './course-sessions.service.js';

import {
  CreateCourseSessionDto,
} from './dto/create-course-session.dto.js';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  PermissionsGuard,
} from '../auth/guards/permissions.guard.js';

import {
  Permissions,
} from '../auth/decorators/permissions.decorator.js';

@Controller('sessions')
export class CourseSessionsController {
  constructor(
    private readonly sessionsService:
      CourseSessionsService,
  ) {}

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get()
  async findAll() {
    return this.sessionsService.findAll();
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
  ) {
    return this.sessionsService.findOne(id);
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.create')
  @Post()
  async create(
    @Body()
    createCourseSessionDto:
      CreateCourseSessionDto,
  ) {
    return this.sessionsService.create(
      createCourseSessionDto,
    );
  }
}
