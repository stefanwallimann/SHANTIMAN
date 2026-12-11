#!/bin/bash

FILE="src/reminders/reminders.scheduler.ts"

cp "$FILE" "${FILE}.tenant-loop.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/reminders/reminders.scheduler.ts"
)

content = file.read_text()

content = content.replace(
"""    console.log(
      '[Reminder] Membership expiration scan',
    );

    /*
      später:
      tenant loop
    */""",
"""    console.log(
      '[Reminder] Membership expiration scan',
    );

    await this.reminders
      .processAllTenants();"""
)

content = content.replace(
"""    console.log(
      '[Reminder] Credit scan',
    );""",
"""    console.log(
      '[Reminder] Credit scan',
    );

    await this.reminders
      .processAllTenants();"""
)

file.write_text(content)

print(
  "✅ Scheduler tenant loop activated"
)
PY

