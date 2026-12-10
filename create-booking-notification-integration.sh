#!/bin/bash

FILE="src/bookings/bookings.module.ts"

cp "$FILE" "${FILE}.notifications.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/bookings/bookings.module.ts")

content = file.read_text()

if "NotificationsModule" not in content:

    content = content.replace(
"""import { Waitlist }
  from '../waitlists/entities/waitlist.entity.js';""",
"""import { Waitlist }
  from '../waitlists/entities/waitlist.entity.js';

import {
  NotificationsModule,
} from '../notifications/notifications.module.js';"""
)

    content = content.replace(
"""TypeOrmModule.forFeature([
      Booking,
      Waitlist,
    ]),""",
"""TypeOrmModule.forFeature([
      Booking,
      Waitlist,
    ]),

    NotificationsModule,"""
)

file.write_text(content)

print(
  "✅ NotificationsModule added"
)
PY

