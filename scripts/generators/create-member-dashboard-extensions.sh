#!/bin/bash

set -e

python3 << 'PY'
from pathlib import Path

attendance_file = Path(
    "src/attendances/attendances.service.ts"
)

content = attendance_file.read_text()

if "async findByUser(" not in content:

    insert = """

  async findByUser(
    tenantId: string,
    userId: string,
  ) {

    return this.attendancesRepository.find({
      where: {
        tenantId,
        userId,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

"""

    content = content.replace(
        "  async create(",
        insert + "  async create("
    )

attendance_file.write_text(content)

print(
    "✅ Attendance user query added"
)
PY

