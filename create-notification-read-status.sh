#!/bin/bash

FILE="src/notifications/enums/notification-status.enum.ts"

cp "$FILE" "${FILE}.read.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/notifications/enums/notification-status.enum.ts"
)

content = file.read_text()

if "READ" not in content:

    content = content.replace(
"""  SENT = 'SENT',

  FAILED = 'FAILED',""",
"""  SENT = 'SENT',

  READ = 'READ',

  FAILED = 'FAILED',"""
)

file.write_text(content)

print("✅ READ status added")
PY

