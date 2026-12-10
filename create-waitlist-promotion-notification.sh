#!/bin/bash

FILE="src/bookings/bookings.service.ts"

cp "$FILE" "${FILE}.promotion-notify.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/bookings/bookings.service.ts")

content = file.read_text()

old = """
    await this.bookingsRepository.save(
      this.bookingsRepository.create({
        tenantId,

        sessionId:
          promoted.sessionId,

        userId:
          promoted.userId,

        status:
          'BOOKED',

        bookedAt:
          new Date(),
      }),
    );
"""

new = """
    const promotedBooking =
      await this.bookingsRepository.save(
        this.bookingsRepository.create({
          tenantId,

          sessionId:
            promoted.sessionId,

          userId:
            promoted.userId,

          status:
            'BOOKED',

          bookedAt:
            new Date(),
        }),
      );

    await this.notificationsService
      .createNotification(

        tenantId,

        promoted.userId,

        NotificationType
          .WAITLIST_PROMOTED,

        'Waitlist Promotion',

        'You received a spot from the waitlist.',
      );
"""

content = content.replace(
    old,
    new,
)

file.write_text(content)

print(
  "✅ Promotion notification added"
)
PY

