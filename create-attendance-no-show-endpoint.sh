#!/bin/bash

CONTROLLER="src/attendances/attendances.controller.ts"

cp "$CONTROLLER" "${CONTROLLER}.no-show.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.controller.ts"
)

content = file.read_text()

endpoint = """

  @Permissions(
    'bookings.manage',
  )
  @Patch(':id/no-show')
  async noShow(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.noShow(
      id,
      tenantId,
    );
  }

"""

if "Patch(':id/no-show')" not in content:

    content = content.rstrip()
    content = content[:-1] + endpoint + "\n}\n"

file.write_text(content)

print(
  "✅ No-show endpoint added"
)
PY

