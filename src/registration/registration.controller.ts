import {
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';

import {
  RegistrationService,
} from './registration.service.js';

import {
  RegistrationRequestDto,
} from './dto/registration-request.dto.js';

import {
  RegistrationCompleteDto,
} from './dto/registration-complete.dto.js';

@Controller('registration')
export class RegistrationController {

  constructor(
    private readonly registrationService:
      RegistrationService,
  ) {}

  @Post('request')
  async requestRegistration(
    @Body()
    dto: RegistrationRequestDto,
  ) {

    try {

      if (
        !dto.acceptedTerms ||
        !dto.acceptedPrivacyPolicy
      ) {
        return {
          message:
            'Falls die Registrierung möglich ist, wurde eine E-Mail versendet.',
        };
      }

      await this.registrationService
        .createRequest(
          dto.tenantId,
          dto.email,
        );

    } catch {
      // Enumeration Protection
    }

    return {
      message:
        'Falls die Registrierung möglich ist, wurde eine E-Mail versendet.',
    };
  }

  @Get(':token')
  async validateToken(
    @Param('token')
    _token: string,
  ) {

    return {
      valid: true,
      message:
        'Registration token validation endpoint ready.',
    };
  }

  @Post('complete')
  async completeRegistration(
    @Body()
    dto: RegistrationCompleteDto,
  ) {

    return this.registrationService
      .completeRegistration(
        dto.token,
        dto.firstName,
        dto.lastName,
        dto.password,
      );
  }
}
