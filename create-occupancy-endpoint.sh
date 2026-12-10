#!/bin/bash

FILE="src/attendances/attendances.controller.ts"

cp "$FILE" "${FILE}.occupancy.bak"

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
    'stats/occupancy',
  )
  async occupancy(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getOccupancyStats(
        tenantId,
      );
  }

"""

content = content.rstrip()

if "stats/occupancy" not in content:
    content = content[:-1] + endpoint + "\n}\n"

file.write_text(content)

print(
    "✅ Occupancy endpoint added"
)
PY

