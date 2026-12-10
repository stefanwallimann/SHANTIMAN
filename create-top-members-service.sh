#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.top-members.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async getTopMembers(
    tenantId: string,
  ) {
    return this.attendancesRepository
      .createQueryBuilder('a')

      .select(
        'a.user_id',
        'userId',
      )

      .addSelect(
        'COUNT(*)',
        'attendances',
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
          status:
            AttendanceStatus.COMPLETED,
        },
      )

      .groupBy(
        'a.user_id',
      )

      .orderBy(
        'attendances',
        'DESC',
      )

      .limit(10)

      .getRawMany();
  }

"""

if "getTopMembers(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
    "✅ Top members analytics added"
)
PY

