import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';

import { UserId } from '../auth/decorators/user-id.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { NoPlatformAdminGuard } from '../studios/studios.controller.js';
import { TenantRegistrationLimiter } from '../tenant-registration/tenant-registration-limiter.service.js';
import { RegisterStudioDto } from './dto/register-studio.dto.js';
import { StudioRegistrationService } from './studio-registration.service.js';

/** For every signed-in user, with or without a studio in the session. */
@Controller('studio-registration')
@UseGuards(JwtAuthGuard, NoPlatformAdminGuard)
export class StudioRegistrationController {
  constructor(
    private readonly service: StudioRegistrationService,
    private readonly limiter: TenantRegistrationLimiter,
  ) {}

  @Get()
  status(@UserId() userId: string) {
    return this.service.status(userId);
  }

  @Post()
  register(
    @UserId() userId: string,
    @Body() dto: RegisterStudioDto,
    @Req() req: Request,
  ) {
    this.limiter.consume(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    return this.service.register(userId, dto);
  }
}
