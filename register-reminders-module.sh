#!/bin/bash

FILE="src/app.module.ts"

cp "$FILE" "${FILE}.reminders.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/app.module.ts")

content = file.read_text()

if "RemindersModule" not in content:

    content = content.replace(
        "import { NotificationsModule",
        "import { RemindersModule } from './reminders/reminders.module.js';\nimport { NotificationsModule"
    )

    content = content.replace(
        "NotificationsModule,",
        "NotificationsModule,\n    RemindersModule,"
    )

file.write_text(content)

print("✅ RemindersModule registered")
PY

