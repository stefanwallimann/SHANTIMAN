#!/bin/bash

FILE="src/reminders/reminders.service.ts"

cp "$FILE" "${FILE}.all-tenants.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/reminders/reminders.service.ts"
)

content = file.read_text()

method = """

  async processAllTenants() {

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

      await this
        .processLowCredits(
          tenant.id,
        );
    }

    return tenants.length;
  }

"""

if "processAllTenants" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ processAllTenants added"
)
PY

