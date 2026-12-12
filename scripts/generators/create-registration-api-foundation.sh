#!/bin/bash

set -e

mkdir -p src/registration/dto

cat > src/registration/dto/registration-request.dto.ts <<'DTO'
import {
  IsEmail,
  IsString,
  IsUUID,
} from 'class-validator';

export class RegistrationRequestDto {

  @IsEmail()
  email!: string;

  @IsString()
  @IsUUID()
  tenantId!: string;
}
DTO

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
    _dto: RegistrationRequestDto,
  ) {

    return {
      message:
        'Falls die Registrierung möglich ist, wurde eine E-Mail versendet.',
    };
  }
}
CONTROLLER

python3 << 'PY'
from pathlib import Path

module_file = Path(
    "src/registration/registration.module.ts"
)

content = module_file.read_text()

if "RegistrationController" not in content:

    content = content.replace(
"""import {
  RegistrationService,
} from './registration.service.js';""",
"""import {
  RegistrationService,
} from './registration.service.js';

import {
  RegistrationController,
} from './registration.controller.js';"""
    )

    content = content.replace(
"""  providers: [
    RegistrationService,
  ],""",
"""  controllers: [
    RegistrationController,
  ],

  providers: [
    RegistrationService,
  ],"""
    )

module_file.write_text(content)

print(
    "✅ RegistrationModule updated"
)
PY

echo "✅ Registration API foundation created"

