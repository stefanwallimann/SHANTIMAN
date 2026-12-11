#!/bin/bash

FILE="src/reminders/reminders.module.ts"

cp "$FILE" "${FILE}.tenant.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/reminders/reminders.module.ts"
)

content = file.read_text()

if "Tenant" not in content:

    content = content.replace(
"""import {
  Membership,
} from '../memberships/entities/membership.entity.js';""",
"""import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  Tenant,
} from '../tenants/entities/tenant.entity.js';"""
)

    content = content.replace(
"""TypeOrmModule.forFeature([
      Membership,
    ]),""",
"""TypeOrmModule.forFeature([
      Membership,
      Tenant,
    ]),"""
)

file.write_text(content)

print("✅ Tenant repository registered")
PY

