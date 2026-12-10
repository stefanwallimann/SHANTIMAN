#!/bin/bash

FILE="src/attendances/attendances.controller.ts"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.controller.ts"
)

content = file.read_text()

block = """

  @Permissions('bookings.read')
  @Get('stats/no-shows')
  async noShows(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getNoShowStats(
        tenantId,
      );
  }

  @Permissions('bookings.read')
  @Get('stats/top-no-shows')
  async topNoShows(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getTopNoShowMembers(
        tenantId,
      );
  }

"""

if "stats/no-shows" not in content:

    content = content.rstrip()
    content = content[:-1] + block + "\n}\n"

file.write_text(content)

print(
  "✅ No-show endpoints added"
)
PY

