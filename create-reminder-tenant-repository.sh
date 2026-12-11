#!/bin/bash

FILE="src/reminders/reminders.service.ts"

cp "$FILE" "${FILE}.tenant-repo.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/reminders/reminders.service.ts"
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
"""private readonly membershipsRepository:
      Repository<Membership>,""",
"""private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      Tenant,
    )
    private readonly tenantsRepository:
      Repository<Tenant>,"""
)

file.write_text(content)

print(
  "✅ Tenant repository injected"
)
PY

