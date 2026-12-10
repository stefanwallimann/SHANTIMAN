#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.top-consumers.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async getTopCreditConsumers(
    tenantId: string,
  ) {

    return this.transactionsRepository
      .createQueryBuilder('t')

      .innerJoin(
        'memberships',
        'm',
        'm.id = t.membership_id',
      )

      .innerJoin(
        'users',
        'u',
        'u.id = m.user_id',
      )

      .select(
        "CONCAT(u.first_name, ' ', u.last_name)",
        'name',
      )

      .addSelect(
        'SUM(ABS(t.credits_change))',
        'creditsUsed',
      )

      .where(
        't.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .groupBy('u.id')
      .addGroupBy('u.first_name')
      .addGroupBy('u.last_name')

      .orderBy(
        'creditsUsed',
        'DESC',
      )

      .limit(10)

      .getRawMany();
  }

"""

if "getTopCreditConsumers(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ Top credit consumers added"
)
PY

