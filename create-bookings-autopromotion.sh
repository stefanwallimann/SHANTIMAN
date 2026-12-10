#!/bin/bash

FILE="src/bookings/bookings.service.ts"

cp "$FILE" "${FILE}.autopromotion.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/bookings/bookings.service.ts")

content = file.read_text()

old = """
    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date();

    return this.bookingsRepository.save(
      booking,
    );
"""

new = """
    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date();

    await this.bookingsRepository.save(
      booking,
    );

    const promoted =
      await this.waitlistRepository.findOne({
        where: {
          tenantId,
          sessionId:
            booking.sessionId,
        },

        order: {
          position: 'ASC',
        },
      });

    if (!promoted) {
      return booking;
    }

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

    await this.waitlistRepository.delete(
      promoted.id,
    );

    const remaining =
      await this.waitlistRepository.find({
        where: {
          tenantId,
          sessionId:
            booking.sessionId,
        },

        order: {
          position: 'ASC',
        },
      });

    let position = 1;

    for (
      const item
      of remaining
    ) {
      item.position =
        position++;

      await this.waitlistRepository.save(
        item,
      );
    }

    return booking;
"""

content = content.replace(
    old,
    new,
)

file.write_text(content)

print("✅ Auto promotion added")
PY

