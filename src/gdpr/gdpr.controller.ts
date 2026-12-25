import {
  Controller,
  Get,
  Delete,
  Req,
  UseGuards,
} from '@nestjs/common';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  GdprService,
} from './gdpr.service.js';

@Controller('me')
@UseGuards(
  JwtAuthGuard,
)
export class GdprController {

  constructor(
    private readonly gdprService:
      GdprService,
  ) {}

  @Delete('account')
  async deleteAccount(
    @Req()
    req: any,
  ) {

    return this.gdprService
      .deleteMyAccount(
        req.user.userId,
      );
  }

  @Get('export')
  async exportData(
    @Req()
    req: any,
  ) {

    return this.gdprService
      .exportUserData(
        req.user.userId,
      );
  }
}
