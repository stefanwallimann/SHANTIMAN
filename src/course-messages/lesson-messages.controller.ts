import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, UseGuards,
} from '@nestjs/common';
import { CourseMessagesService } from './course-messages.service.js';
import { CreateCourseMessageDto } from './dto/create-course-message.dto.js';
import { UpdateCourseMessageDto } from './dto/update-course-message.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { TenantId } from '../auth/decorators/tenant-id.decorator.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';

@Controller('courses/:courseId/lessons/:lessonId/messages')
@UseGuards(JwtAuthGuard, TenantContextGuard)
export class LessonMessagesController {
  constructor(private readonly service: CourseMessagesService) {}

  @Get()
  list(@TenantId() t: string, @Param('courseId') c: string,
    @Param('lessonId') l: string, @UserId() u: string) {
    return this.service.list(t, c, l, u);
  }

  @Post()
  create(@TenantId() t: string, @Param('courseId') c: string,
    @Param('lessonId') l: string, @UserId() u: string,
    @Body() dto: CreateCourseMessageDto) {
    return this.service.create(t, c, l, u, dto);
  }

  @Get(':messageId')
  get(@TenantId() t: string, @Param('courseId') c: string,
    @Param('lessonId') l: string, @Param('messageId') m: string,
    @UserId() u: string) {
    return this.service.get(t, c, m, u, l);
  }

  @Patch(':messageId')
  update(@TenantId() t: string, @Param('courseId') c: string,
    @Param('lessonId') l: string, @Param('messageId') m: string,
    @UserId() u: string, @Body() dto: UpdateCourseMessageDto) {
    return this.service.update(t, c, m, u, dto, l);
  }

  @Delete(':messageId')
  remove(@TenantId() t: string, @Param('courseId') c: string,
    @Param('lessonId') l: string, @Param('messageId') m: string,
    @UserId() u: string) {
    return this.service.remove(t, c, m, u, l);
  }

  @Patch(':messageId/publish')
  publish(@TenantId() t: string, @Param('courseId') c: string,
    @Param('lessonId') l: string, @Param('messageId') m: string,
    @UserId() u: string) {
    return this.service.publish(t, c, m, u, l);
  }

  @Patch(':messageId/withdraw')
  withdraw(@TenantId() t: string, @Param('courseId') c: string,
    @Param('lessonId') l: string, @Param('messageId') m: string,
    @UserId() u: string) {
    return this.service.withdrawPublication(t, c, m, u, l);
  }
}
