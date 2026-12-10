#!/bin/bash

FILE="src/bookings/bookings.module.ts"

cp "$FILE" "${FILE}.waitlists.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/bookings/bookings.module.ts")

content = file.read_text()

if "Waitlist" not in content:

    content = content.replace(
"""import { Booking }
  from './entities/booking.entity.js';""",
"""import { Booking }
  from './entities/booking.entity.js';

import { Waitlist }
  from '../waitlists/entities/waitlist.entity.js';"""
)

    content = content.replace(
"""Booking,""",
"""Booking,
      Waitlist,"""
)

file.write_text(content)

print("✅ Waitlist repository registered")
PY
