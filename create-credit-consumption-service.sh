#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.credit-consumption.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async getCreditConsumption(
    tenantId: string,
  ) {

    const today =
      new Date();

    const dayStart =
      new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );

    const monthStart =
      new Date(
        today.getFullYear(),
        today.getMonth(),
        1,
      );

    const yearStart =
      new Date(
        today.getFullYear(),
        0,
        1,
      );

    const countSince =
      async (start: Date) =>
        this.transactionsRepository.count({
          where: {
            tenantId,
            createdAt:
              MoreThanOrEqual(
                start,
              ),
          },
        });

    return {
      today:
        await countSince(
          dayStart,
        ),
      month:
        await countSince(
          monthStart,
        ),
      year:
        await countSince(
          yearStart,
        ),
    };
  }

"""

if "getCreditConsumption(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ Credit consumption added"
)
PY

