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

import { CoursesService }
  from './courses.service.js';

import { CreateCourseDto }
  from './dto/create-course.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

import { AuthUser }
  from '../auth/interfaces/auth-user.interface.js';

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
    @Req() req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.coursesService.findByTenant(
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

    return this.coursesService.findOne(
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
    createCourseDto: CreateCourseDto,

    @Req()
    req: Request,
  ) {
    const user =
      req.user as AuthUser;

    return this.coursesService.create(
      createCourseDto,
      user.tenantId,
    );
  }
}
