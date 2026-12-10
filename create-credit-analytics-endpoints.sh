#!/bin/bash

FILE="src/attendances/attendances.controller.ts"

cp "$FILE" "${FILE}.credit-analytics.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.controller.ts"
)

content = file.read_text()

block = """

  @Permissions('bookings.read')
  @Get('stats/credit-consumption')
  async creditConsumption(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getCreditConsumption(
        tenantId,
      );
  }

  @Permissions('bookings.read')
  @Get('stats/top-credit-consumers')
  async topCreditConsumers(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getTopCreditConsumers(
        tenantId,
      );
  }

  @Permissions('bookings.read')
  @Get('stats/membership-products')
  async membershipProducts(
    @TenantId()
    tenantId: string,
  ) {
    return this.service
      .getMembershipProductStats(
        tenantId,
      );
  }

"""

if "stats/credit-consumption" not in content:

    content = content.rstrip()
    content = content[:-1] + block + "\n}\n"

file.write_text(content)

print(
  "✅ Credit analytics endpoints added"
)
PY

