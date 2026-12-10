#!/bin/bash

FILE=src/attendances/attendances.service.ts

#
# BadRequestException import
#

perl -0pi -e '
s/ConflictException,/ConflictException,\n  BadRequestException,/s
' "$FILE"

#
# Membership enums imports
#

grep -q "MembershipStatus" "$FILE" || \
sed -i "/membership-transaction.entity.js';/a\\
\\
import {\\
  MembershipStatus,\\
} from '../memberships/enums/membership-status.enum.js';\\
\\
import {\\
  MembershipProductType,\\
} from '../memberships/enums/membership-product-type.enum.js';" \
"$FILE"

#
# Repository injections
#

grep -q "membershipsRepository" "$FILE" || \
perl -0pi -e '
s/private readonly bookingsRepository:\s*Repository<Booking>,/private readonly bookingsRepository:\n      Repository<Booking>,\n\n    \@InjectRepository(\n      Membership,\n    )\n    private readonly membershipsRepository:\n      Repository<Membership>,\n\n    \@InjectRepository(\n      MembershipProduct,\n    )\n    private readonly productsRepository:\n      Repository<MembershipProduct>,\n\n    \@InjectRepository(\n      MembershipTransaction,\n    )\n    private readonly transactionsRepository:\n      Repository<MembershipTransaction>,/s
' "$FILE"

echo ""
echo "✅ Attendance service fixed"
echo ""
