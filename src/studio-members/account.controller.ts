import {
  Controller, Delete, Get, Param, ParseUUIDPipe, Req, UseGuards,
} from '@nestjs/common';

import { AuthService } from '../auth/auth.service.js';
import type { Session } from '../auth/auth.service.js';
import { UserId } from '../auth/decorators/user-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { StudioMembersService } from './studio-members.service.js';

/**
 * The user's own data across all studios, for every session. The studio comes
 * from the path, so everything must be limited to the user of the session.
 */
@Controller('account')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(
    private readonly service: StudioMembersService,
    private readonly authService: AuthService,
  ) {}

  @Get('enrollments')
  enrollments(@UserId() userId: string) {
    return this.service.findEnrollments(userId);
  }

  /** What ending the membership would affect. */
  @Get('memberships/:studioId')
  affected(
    @Param('studioId', ParseUUIDPipe) studioId: string,
    @UserId() userId: string,
  ) {
    return this.service.findAffected(studioId, userId);
  }

  /**
   * Also possible while the studio is inactive. A session in this studio
   * becomes invalid, so it is replaced by one without a studio.
   */
  @Delete('memberships/:studioId')
  async leave(
    @Param('studioId', ParseUUIDPipe) studioId: string,
    @Req() { user }: { user: Session & { tenantId: string | null } },
  ): Promise<{ accessToken: string | null }> {
    await this.service.endMembership(studioId, user.userId, user.userId);
    return user.tenantId === studioId
      ? this.authService.leaveStudio(user)
      : { accessToken: null };
  }
}
