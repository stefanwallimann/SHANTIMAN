import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CoursesService } from './courses.service.js';

import { CreateCourseDto } from './dto/create-course.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

@Controller('courses')
export class CoursesController {
  constructor(
    private readonly coursesService: CoursesService,
  ) {}

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get()
  async findAll() {
    return this.coursesService.findAll();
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
    return this.coursesService.findOne(id);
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
  ) {
    return this.coursesService.create(
      createCourseDto,
    );
  }
}
