#!/bin/bash

FILE="src/attendances/attendances.service.ts"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async getNoShowStats(
    tenantId: string,
  ) {

    const total =
      await this.attendancesRepository.count({
        where: {
          tenantId,
        },
      });

    const noShows =
      await this.attendancesRepository.count({
        where: {
          tenantId,
          status:
            AttendanceStatus.NO_SHOW,
        },
      });

    return {
      totalAttendances:
        total,

      noShows,

      noShowRate:
        total === 0
        ? 0
        : Number(
            (
              noShows /
              total *
              100
            ).toFixed(2),
          ),
    };
  }

"""

if "getNoShowStats(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ No-show analytics added"
)
PY

