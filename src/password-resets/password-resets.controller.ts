import {
  Body,
  Controller,
  Post,
} from '@nestjs/common';

import {
  PasswordResetsService,
} from './password-resets.service.js';

import {
  PasswordResetRequestDto,
} from './dto/password-reset-request.dto.js';

import {
  PasswordResetCompleteDto,
} from './dto/password-reset-complete.dto.js';

@Controller(
  'password-reset',
)
export class PasswordResetsController {

  constructor(
    private readonly passwordResetsService:
      PasswordResetsService,
  ) {}

  @Post('request')
  async requestReset(
    @Body()
    dto: PasswordResetRequestDto,
  ) {

    try {

      await this
        .passwordResetsService
        .createReset(
          dto.email,
        );

    } catch {
      // Enumeration Protection
    }

    return {
      message:
        'Falls das Konto existiert, wurde eine E-Mail versendet.',
    };
  }

  @Post('complete')
  async completeReset(
    @Body()
    dto: PasswordResetCompleteDto,
  ) {

    return this
      .passwordResetsService
      .resetPassword(
        dto.token,
        dto.password,
      );
  }
}
