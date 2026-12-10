#!/bin/bash

FILE="src/bookings/bookings.service.ts"

cp "$FILE" "${FILE}.promotion.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/bookings/bookings.service.ts")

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
"""private readonly bookingsRepository:
      Repository<Booking>,""",
"""private readonly bookingsRepository:
      Repository<Booking>,

    @InjectRepository(
      Waitlist,
    )
    private readonly waitlistRepository:
      Repository<Waitlist>,"""
)

file.write_text(content)

print("✅ Waitlist repository injected")
PY
