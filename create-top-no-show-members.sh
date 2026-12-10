#!/bin/bash

FILE="src/attendances/attendances.service.ts"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async getTopNoShowMembers(
    tenantId: string,
  ) {

    return this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'users',
        'u',
        'u.id = a.user_id',
      )

      .select(
        \"CONCAT(u.first_name, ' ', u.last_name)\",
        'name',
      )

      .addSelect(
        'COUNT(*)',
        'noShows',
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
          status: 'NO_SHOW',
        },
      )

      .groupBy(
        'u.id',
      )

      .addGroupBy(
        'u.first_name',
      )

      .addGroupBy(
        'u.last_name',
      )

      .orderBy(
        'noShows',
        'DESC',
      )

      .limit(10)

      .getRawMany();
  }

"""

if "getTopNoShowMembers(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ Top no-show analytics added"
)
PY

