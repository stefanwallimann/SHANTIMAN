#!/bin/bash

set -e

FILE="src/app.module.ts"

cp "$FILE" "${FILE}.pre-notification-fix"

python3 << 'PY'
from pathlib import Path

file = Path("src/app.module.ts")
content = file.read_text()

#
# Notification Entity importieren
#
notification_import = """
import {
  Notification,
} from './notifications/entities/notification.entity.js';
"""

if "notification.entity.js" not in content:

    marker = (
        "import { RemindersModule } "
        "from './reminders/reminders.module.js';"
    )

    content = content.replace(
        marker,
        marker + notification_import,
    )

#
# Notification Entity registrieren
#
old_block = """
        MembershipTransaction,

        Attendance,
      ],
"""

new_block = """
        MembershipTransaction,

        Attendance,
        Notification,
      ],
"""

if "Attendance,\n        Notification," not in content:
    content = content.replace(
        old_block,
        new_block,
    )

file.write_text(content)

print("✅ Notification entity added to TypeORM")
PY

echo ""
echo "✅ Patch complete"
echo ""

