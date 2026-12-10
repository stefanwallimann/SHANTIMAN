import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { Request } from 'express';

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

import {
  AuthUser,
} from '../auth/interfaces/auth-user.interface.js';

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
  async findAll(
    @Req() req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.sessionsService.findByTenant(
      user.tenantId,
    );
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.sessionsService.findOne(
      id,
      user.tenantId,
    );
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.create')
  @Post()
  async create(
    @Body()
    dto: CreateCourseSessionDto,

    @Req()
    req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.sessionsService.create(
      dto,
      user.tenantId,
    );
  }
}
