#!/bin/bash

set -e

FILE="src/app.module.ts"

cp "$FILE" "${FILE}.notification-registration.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/app.module.ts"
)

content = file.read_text()

#
# Import hinzufügen
#

import_block = """import { NotificationsModule } from './notifications/notifications.module.js';"""

notification_import = """import {
  Notification,
} from './notifications/entities/notification.entity.js';

import { NotificationsModule } from './notifications/notifications.module.js';"""

if (
    "notification.entity.js" not in content
):
    content = content.replace(
        import_block,
        notification_import,
    )

#
# Entity registrieren
#

old = """        Attendance,
      ],"""

new = """        Attendance,

        Notification,
      ],"""

if (
    "Notification," not in content
):
    content = content.replace(
        old,
        new,
    )

file.write_text(content)

print(
  "✅ Notification entity registered"
)
PY

