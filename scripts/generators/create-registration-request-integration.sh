#!/bin/bash

set -e

cat > src/registration/registration.controller.ts <<'CONTROLLER'
import {
  Body,
  Controller,
  Post,
} from '@nestjs/common';

import {
  RegistrationService,
} from './registration.service.js';

import {
  RegistrationRequestDto,
} from './dto/registration-request.dto.js';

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
}
CONTROLLER

echo "✅ Registration request integration added"

