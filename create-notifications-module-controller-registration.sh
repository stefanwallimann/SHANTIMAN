#!/bin/bash

FILE="src/notifications/notifications.module.ts"

cp "$FILE" "${FILE}.controller.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/notifications/notifications.module.ts"
)

content = file.read_text()

if "NotificationsController" not in content:

    content = content.replace(
"""import {
  NotificationsService,
} from './notifications.service.js';""",
"""import {
  NotificationsService,
} from './notifications.service.js';

import {
  NotificationsController,
} from './notifications.controller.js';"""
)

    content = content.replace(
"""providers: [
    NotificationsService,
  ],""",
"""controllers: [
    NotificationsController,
  ],

  providers: [
    NotificationsService,
  ],"""
)

file.write_text(content)

print(
  "✅ Controller registered"
)
PY

