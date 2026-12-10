#!/bin/bash

FILE="src/app.module.ts"

cp "$FILE" "${FILE}.waitlists.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/app.module.ts"
)

content = file.read_text()

if "WaitlistsModule" not in content:

    content = content.replace(
        "import { AttendancesModule }",
        "import { WaitlistsModule } from './waitlists/waitlists.module.js';\nimport { AttendancesModule }"
    )

    content = content.replace(
        "AttendancesModule,",
        "AttendancesModule,\n    WaitlistsModule,"
    )

file.write_text(content)

print(
  "✅ WaitlistsModule registered"
)
PY

