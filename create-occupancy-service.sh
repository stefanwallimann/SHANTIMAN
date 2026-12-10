#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.occupancy.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async getOccupancyStats(
    tenantId: string,
  ) {
    return this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'course_sessions',
        's',
        's.id = a.session_id',
      )

      .innerJoin(
        'courses',
        'c',
        'c.id = s.course_id',
      )

      .select(
        'c.title',
        'courseTitle',
      )

      .addSelect(
        'COUNT(a.id)',
        'attendees',
      )

      .addSelect(
        'AVG(s.max_participants)',
        'capacity',
      )

      .where(
        'a.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .andWhere(
        'a.status = :status',
        {
          status: "COMPLETED",
        },
      )

      .groupBy(
        'c.title',
      )

      .orderBy(
        'attendees',
        'DESC',
      )

      .getRawMany();
  }

"""

content = content.rstrip()

if "getOccupancyStats" not in content:
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
    "✅ Occupancy analytics added"
)
PY

