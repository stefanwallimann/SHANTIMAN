#!/bin/bash

FILE="src/attendances/attendances.controller.ts"

cp "$FILE" "${FILE}.analytics-endpoints.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.controller.ts"
)

content = file.read_text()

snippet = """

  @Permissions(
    'bookings.read',
  )
  @Get(
    'stats/popular-courses',
  )
  async popularCourses(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getPopularCourses(
        tenantId,
      );
  }

"""

content = content.rstrip()
content = content[:-1] + snippet + "\n}\n"

file.write_text(content)

print(
  "✅ Popular course endpoint added"
)
PY

