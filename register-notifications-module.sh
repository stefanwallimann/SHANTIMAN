#!/bin/bash

FILE="src/app.module.ts"

cp "$FILE" "${FILE}.notifications.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/app.module.ts"
)

content = file.read_text()

if "NotificationsModule" not in content:

    content = content.replace(
        "import { WaitlistsModule",
        "import { NotificationsModule } from './notifications/notifications.module.js';\nimport { WaitlistsModule"
    )

    content = content.replace(
        "WaitlistsModule,",
        "WaitlistsModule,\n    NotificationsModule,"
    )

file.write_text(content)

print(
  "✅ NotificationsModule registered"
)
PY

