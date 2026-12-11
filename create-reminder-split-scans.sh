#!/bin/bash

FILE="src/reminders/reminders.service.ts"

cp "$FILE" "${FILE}.split-scans.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/reminders/reminders.service.ts"
)

content = file.read_text()

# alte Methode entfernen
import re

content = re.sub(
    r'async processAllTenants\(\)[\s\S]*?return tenants\.length;\s+\}',
    '',
    content,
    flags=re.MULTILINE
)

new_methods = """

  async processExpiringMembershipsForAllTenants() {

    const tenants =
      await this.tenantsRepository.find();

    for (
      const tenant
      of tenants
    ) {
      await this
        .processExpiringMemberships(
          tenant.id,
        );
    }

    return tenants.length;
  }

  async processLowCreditsForAllTenants() {

    const tenants =
      await this.tenantsRepository.find();

    for (
      const tenant
      of tenants
    ) {
      await this
        .processLowCredits(
          tenant.id,
        );
    }

    return tenants.length;
  }

"""

content = content.rstrip()
content = content[:-1] + new_methods + "\n}\n"

file.write_text(content)

print(
  "✅ Tenant scans split"
)
PY

