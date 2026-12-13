import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';

import {
  EmailVerificationsService,
} from './email-verifications.service.js';

@Controller(
  'verify-email',
)
export class EmailVerificationsController {

  constructor(
    private readonly emailVerificationsService:
      EmailVerificationsService,
  ) {}

  @Get(':token')
  async verifyEmail(
    @Param('token')
    token: string,
  ) {

    return this
      .emailVerificationsService
      .verify(
        token,
      );
  }
}
