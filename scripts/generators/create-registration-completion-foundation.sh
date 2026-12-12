#!/bin/bash

set -e

mkdir -p src/registration/dto

cat > src/registration/dto/registration-complete.dto.ts <<'DTO'
import {
  IsString,
  MinLength,
} from 'class-validator';

export class RegistrationCompleteDto {

  @IsString()
  token!: string;

  @IsString()
  @MinLength(1)
  firstName!: string;

  @IsString()
  @MinLength(1)
  lastName!: string;

  @IsString()
  @MinLength(12)
  password!: string;
}
DTO

python3 << 'PY'
from pathlib import Path

controller = Path(
    "src/registration/registration.controller.ts"
)

content = controller.read_text()

if "RegistrationCompleteDto" not in content:

    content = content.replace(
"""import {
  RegistrationRequestDto,
} from './dto/registration-request.dto.js';""",
"""import {
  RegistrationRequestDto,
} from './dto/registration-request.dto.js';

import {
  RegistrationCompleteDto,
} from './dto/registration-complete.dto.js';"""
    )

    content = content.replace(
"""import {
  Body,
  Controller,
  Post,
} from '@nestjs/common';""",
"""import {
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';"""
    )

    content = content.replace(
"""
}
""",
"""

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
    _dto: RegistrationCompleteDto,
  ) {

    return {
      message:
        'Registration completion endpoint ready.',
    };
  }
}
"""
    )

controller.write_text(content)

print(
    "✅ Registration controller extended"
)
PY

echo "✅ Registration completion foundation created"

