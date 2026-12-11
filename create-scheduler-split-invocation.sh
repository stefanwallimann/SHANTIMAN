#!/bin/bash

FILE="src/reminders/reminders.scheduler.ts"

cp "$FILE" "${FILE}.split.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/reminders/reminders.scheduler.ts"
)

content = file.read_text()

content = content.replace(
"""await this.reminders
      .processAllTenants();""",
"""await this.reminders
      .processExpiringMembershipsForAllTenants();""",
1
)

content = content.replace(
"""await this.reminders
      .processAllTenants();""",
"""await this.reminders
      .processLowCreditsForAllTenants();""",
1
)

file.write_text(content)

print(
  "✅ Scheduler calls split"
)
PY

