#!/bin/bash

cp src/attendances/attendances.service.ts \
   src/attendances/attendances.service.ts.commit020.bak

cp src/attendances/attendances.controller.ts \
   src/attendances/attendances.controller.ts.commit020.bak

#
# MoreThanOrEqual import ergänzen
#

grep -q "MoreThanOrEqual" \
src/attendances/attendances.service.ts

if [ $? -ne 0 ]; then

sed -i \
"s/import { Repository, } from 'typeorm';/import { Repository, MoreThanOrEqual } from 'typeorm';/" \
src/attendances/attendances.service.ts

fi

#
# Usage Methoden anhängen
#

perl -0pi -e '
s/\n}\s*$/

  getCurrentMonthStart() {
    const now = new Date();

    return new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
    );
  }

  async getUsageCount(
    membershipId: string,
    tenantId: string,
    fromDate: Date,
  ) {
    return this.attendancesRepository.count({
      where: {
        tenantId,
        membershipId,
        status: AttendanceStatus.COMPLETED,
        completedAt:
          MoreThanOrEqual(
            fromDate,
          ),
      },
    });
  }

}
/s
' src/attendances/attendances.service.ts

#
# Controller Endpoint ergänzen
#

perl -0pi -e '
s/\n}\s*$/

  \@Permissions('\''bookings.read'\'')
  \@Get('\''usage\/:membershipId'\'')
  async getUsage(
    \@Param('\''membershipId'\'')
    membershipId: string,

    \@TenantId()
    tenantId: string,
  ) {
    return {
      count:
        await this.service.getUsageCount(
          membershipId,
          tenantId,
          this.service.getCurrentMonthStart(),
        ),
    };
  }

}
/s
' src/attendances/attendances.controller.ts

echo ""
echo "==================================="
echo "COMMIT 021 APPLIED"
echo "==================================="
echo ""
echo "Added:"
echo "GET /attendances/usage/:membershipId"
echo ""
echo "Usage counter for FLEX memberships"
echo ""
