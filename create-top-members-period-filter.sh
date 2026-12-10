#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.period-filter.bak"

python3 << 'PY'
from pathlib import Path
import re

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

pattern = r"async getTopMembers\([\s\S]*?getRawMany\(\);\s+\}"

replacement = """
async getTopMembers(
    tenantId: string,
    period: string = 'month',
  ) {

    const start =
      this.getUsagePeriodStart(
        period.toUpperCase(),
      );

    const query =
      this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'users',
        'u',
        'u.id = a.user_id',
      )

      .select(
        'u.id',
        'userId',
      )

      .addSelect(
        \"CONCAT(u.first_name, ' ', u.last_name)\",
        'name',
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
          status: 'COMPLETED',
        },
      );

    if (
      period !== 'all'
    ) {
      query.andWhere(
        'a.completed_at >= :start',
        {
          start,
        },
      );
    }

    return query
      .groupBy('u.id')
      .addGroupBy('u.first_name')
      .addGroupBy('u.last_name')
      .orderBy(
        'attendances',
        'DESC',
      )
      .limit(10)
      .getRawMany();
  }
"""

content = re.sub(
    pattern,
    replacement,
    content,
    count=1,
)

file.write_text(content)

print(
  "✅ Top members upgraded"
)
PY

