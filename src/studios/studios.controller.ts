import {
  CanActivate, Controller, ExecutionContext, ForbiddenException, Get,
  Injectable, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';

import { UserId } from '../auth/decorators/user-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { SearchStudiosDto } from './dto/search-studios.dto.js';
import { StudiosService } from './studios.service.js';

/** SUPER_ADMIN has no part in the courses of a studio. */
@Injectable()
export class NoPlatformAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest();
    if (user?.roles?.includes('SUPER_ADMIN')) {
      throw new ForbiddenException('Not available for SUPER_ADMIN');
    }
    return true;
  }
}

/**
 * Studios as seen from outside. Unlike all other studio endpoints, the studio
 * comes from the path and not from the session: the user need not belong to
 * it. Return public data and the user's own enrollments only.
 */
@Controller('studios')
@UseGuards(JwtAuthGuard, NoPlatformAdminGuard)
export class StudiosController {
  constructor(private readonly service: StudiosService) {}

  @Get()
  search(@UserId() userId: string, @Query() { search }: SearchStudiosDto) {
    return this.service.search(userId, search);
  }

  @Get(':studioId')
  findOne(
    @Param('studioId', ParseUUIDPipe) studioId: string,
    @UserId() userId: string,
  ) {
    return this.service.findOne(studioId, userId);
  }

  @Get(':studioId/courses/:courseId')
  findCourse(
    @Param('studioId', ParseUUIDPipe) studioId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @UserId() userId: string,
  ) {
    return this.service.findCourse(studioId, courseId, userId);
  }

  @Post(':studioId/courses/:courseId/enrollments')
  request(
    @Param('studioId', ParseUUIDPipe) studioId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @UserId() userId: string,
  ) {
    return this.service.requestEnrollment(studioId, courseId, userId);
  }

  @Patch(':studioId/courses/:courseId/enrollments/:id/withdraw')
  withdraw(
    @Param('studioId', ParseUUIDPipe) studioId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UserId() userId: string,
  ) {
    return this.service.withdrawEnrollment(studioId, courseId, id, userId);
  }
}
