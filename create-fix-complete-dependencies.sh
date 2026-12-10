#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.pre-fix.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/attendances/attendances.service.ts")
content = file.read_text()

#
# BadRequestException
#

if "BadRequestException" not in content:
    content = content.replace(
"""import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';""",
"""import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';"""
)

#
# MembershipStatus
#

if "membership-status.enum" not in content:
    content = content.replace(
"""import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';""",
"""import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';

import {
  MembershipStatus,
} from '../memberships/enums/membership-status.enum.js';

import {
  MembershipProductType,
} from '../memberships/enums/membership-product-type.enum.js';"""
)

#
# Constructor repositories
#

old = """@InjectRepository(
      Booking,
    )
    private readonly bookingsRepository:
      Repository<Booking>,
  ) {}"""

new = """@InjectRepository(
      Booking,
    )
    private readonly bookingsRepository:
      Repository<Booking>,

    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      MembershipProduct,
    )
    private readonly productsRepository:
      Repository<MembershipProduct>,

    @InjectRepository(
      MembershipTransaction,
    )
    private readonly transactionsRepository:
      Repository<MembershipTransaction>,
  ) {}"""

if "membershipsRepository" not in content:
    content = content.replace(old, new)

file.write_text(content)

print("✅ Dependencies patched")
PY

echo ""
echo "==================================="
echo "Attendance dependencies fixed"
echo "==================================="
echo ""

