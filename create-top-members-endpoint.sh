#!/bin/bash

FILE="src/attendances/attendances.controller.ts"

cp "$FILE" "${FILE}.top-members.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.controller.ts"
)

content = file.read_text()

endpoint = """

  @Permissions(
    'bookings.read',
  )
  @Get(
    'stats/top-members',
  )
  async topMembers(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getTopMembers(
        tenantId,
      );
  }

"""

if "stats/top-members" not in content:

    content = content.rstrip()
    content = content[:-1] + endpoint + "\n}\n"

file.write_text(content)

print(
    "✅ Top member endpoint added"
)
PY

