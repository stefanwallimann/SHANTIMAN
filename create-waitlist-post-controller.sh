#!/bin/bash

FILE="src/waitlists/waitlists.controller.ts"

cp "$FILE" "${FILE}.post.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/waitlists/waitlists.controller.ts"
)

content = file.read_text()

if "@Post()" not in content:

    content = content.replace(
"""import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';""",
"""import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';"""
)

    content = content.replace(
"""import {
  WaitlistsService,
} from './waitlists.service.js';""",
"""import {
  WaitlistsService,
} from './waitlists.service.js';

import {
  CreateWaitlistDto,
} from './dto/create-waitlist.dto.js';"""
)

endpoint = """

  @Permissions(
    'bookings.create',
  )
  @Post()
  async create(

    @Body()
    dto: CreateWaitlistDto,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.create(
      dto,
      tenantId,
    );
  }

"""

    content = content.rstrip()
    content = content[:-1] + endpoint + "\n}\n"

file.write_text(content)

print(
  "✅ Waitlist POST endpoint added"
)
PY

