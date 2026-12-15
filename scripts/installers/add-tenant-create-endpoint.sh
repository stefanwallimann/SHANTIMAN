#!/bin/bash
set -e

FILE="src/tenants/tenants.controller.ts"

cp "$FILE" "${FILE}.bak"

python3 << 'PY'
from pathlib import Path

p = Path("src/tenants/tenants.controller.ts")
text = p.read_text()

# Import erweitern

text = text.replace(
"""  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';""",
"""  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';"""
)

if "CreateTenantDto" not in text:
    text = text.replace(
        "import { TenantsService } from './tenants.service.js';",
        """import { TenantsService } from './tenants.service.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';"""
    )

if "@Post()" not in text:

    marker = """  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Get()
  async findAll() {
    return this.tenantsService.findAll();
  }
"""

    insert = """  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('settings.manage')
  @Post()
  async create(
    @Body()
    dto: CreateTenantDto,
  ) {
    return this.tenantsService.create(
      dto,
    );
  }

""" + marker

    text = text.replace(
        marker,
        insert
    )

p.write_text(text)

print("controller patched")
PY

echo ""
echo "================================="
echo "POST /TENANTS ADDED"
echo "================================="
