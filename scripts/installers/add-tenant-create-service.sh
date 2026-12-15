#!/bin/bash
set -e

FILE="src/tenants/tenants.service.ts"

cp "$FILE" "${FILE}.bak"

python3 << 'PY'
from pathlib import Path

p = Path("src/tenants/tenants.service.ts")
text = p.read_text()

if "CreateTenantDto" not in text:
    text = text.replace(
        "import { TenantStaff } from './entities/tenant-staff.entity.js';",
        """import { TenantStaff } from './entities/tenant-staff.entity.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';"""
    )

if "async create(" not in text:
    text = text.replace(
"""  async findAll() {
    return this.tenantsRepository.find();
  }

  async findOne(id: string) {""",
"""  async findAll() {
    return this.tenantsRepository.find();
  }

  async create(
    dto: CreateTenantDto,
  ) {

    const tenant =
      await this.tenantsRepository.save(
        this.tenantsRepository.create({
          name: dto.name,
          slug: dto.slug,
          email: dto.email,
        }),
      );

    await this.settingsRepository.save(
      this.settingsRepository.create({
        tenantId: tenant.id,
      }),
    );

    return tenant;
  }

  async findOne(id: string) {"""
    )

p.write_text(text)

print("tenant service patched")
PY

echo ""
echo "==================================="
echo "TENANT SERVICE CREATE ADDED"
echo "==================================="
