#!/bin/bash

FILE="src/bookings/bookings.service.ts"

cp "$FILE" "${FILE}.notify.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/bookings/bookings.service.ts")

content = file.read_text()

if "NotificationsService" not in content:

    content = content.replace(
"""import { CreateBookingDto }
  from './dto/create-booking.dto.js';""",
"""import { CreateBookingDto }
  from './dto/create-booking.dto.js';

import {
  NotificationsService,
} from '../notifications/notifications.service.js';

import {
  NotificationType,
} from '../notifications/enums/notification-type.enum.js';"""
)

    content = content.replace(
"""private readonly waitlistRepository:
      Repository<Waitlist>,""",
"""private readonly waitlistRepository:
      Repository<Waitlist>,

    private readonly notificationsService:
      NotificationsService,"""
)

file.write_text(content)

print(
  "✅ Notification service injected"
)
PY

