#!/bin/bash

FILE="src/attendances/attendances.controller.ts"

cp "$FILE" "${FILE}.controller-v2.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.controller.ts"
)

content = file.read_text()

if "Query" not in content:

    content = content.replace(
"""  Param,""",
"""  Param,
  Query,"""
)

content = content.replace(
"""return this.service
      .getTopMembers(
        tenantId,
      );""",
"""return this.service
      .getTopMembers(
        tenantId,
        period,
      );"""
)

content = content.replace(
"""@TenantId()
    tenantId: string,""",
"""@TenantId()
    tenantId: string,

    @Query('period')
    period: string = 'month',"""
)

file.write_text(content)

print(
  "✅ Controller upgraded"
)
PY

