#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.no-show.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async noShow(
    attendanceId: string,
    tenantId: string,
  ) {

    const attendance =
      await this.attendancesRepository.findOne({
        where: {
          id: attendanceId,
          tenantId,
        },
      });

    if (!attendance) {
      throw new NotFoundException(
        'Attendance not found',
      );
    }

    attendance.status =
      AttendanceStatus.NO_SHOW;

    return this.attendancesRepository.save(
      attendance,
    );
  }

"""

if "async noShow(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ No-show service added"
)
PY

