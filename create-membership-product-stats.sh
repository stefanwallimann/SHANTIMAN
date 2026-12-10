#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.product-stats.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

method = """

  async getMembershipProductStats(
    tenantId: string,
  ) {

    return this.membershipsRepository
      .createQueryBuilder('m')

      .innerJoin(
        'membership_products',
        'p',
        'p.id = m.membership_product_id',
      )

      .select(
        'p.name',
        'product',
      )

      .addSelect(
        'COUNT(*)',
        'activeMemberships',
      )

      .where(
        'm.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .groupBy(
        'p.name',
      )

      .orderBy(
        'activeMemberships',
        'DESC',
      )

      .getRawMany();
  }

"""

if "getMembershipProductStats(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ Membership product stats added"
)
PY

