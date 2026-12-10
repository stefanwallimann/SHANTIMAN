#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.commit023.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

marker = """
  async getUsageCount(
"""

helper = """
  getUsagePeriodStart(
    period: string,
  ): Date {
    const now =
      new Date();

    switch (period) {

      case 'DAY':
        return new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
        );

      case 'WEEK': {
        const day =
          now.getDay();

        const diff =
          day === 0
          ? 6
          : day - 1;

        const monday =
          new Date(now);

        monday.setDate(
          now.getDate() - diff,
        );

        monday.setHours(
          0,0,0,0,
        );

        return monday;
      }

      case 'YEAR':
        return new Date(
          now.getFullYear(),
          0,
          1,
        );

      case 'MONTH':
      default:
        return new Date(
          now.getFullYear(),
          now.getMonth(),
          1,
        );
    }
  }

"""

if "getUsagePeriodStart" not in content:

    content = content.replace(
        marker,
        helper + marker
    )

file.write_text(content)

print(
  "✅ Usage period helper added"
)
PY

