#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.pre-complete-imports.bak"

#
# BadRequestException import erweitern
#

grep -q "BadRequestException" "$FILE" || \
perl -0pi -e "
s/ConflictException,/ConflictException,\n  BadRequestException,/s
" "$FILE"

#
# Membership Entity Imports
#

grep -q "membership.entity" "$FILE" || \
sed -i "/booking.entity.js';/a\\
\\
import {\\
  Membership,\\
} from '../memberships/entities/membership.entity.js';\\
\\
import {\\
  MembershipProduct,\\
} from '../memberships/entities/membership-product.entity.js';\\
\\
import {\\
  MembershipTransaction,\\
} from '../memberships/entities/membership-transaction.entity.js';" \
"$FILE"

#
# Enum Imports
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
# Constructor Repositories
#

grep -q "membershipsRepository" "$FILE" || \
perl -0pi -e '
s/Repository<Booking>,/Repository<Booking>,\n\n    \@InjectRepository(\n      Membership,\n    )\n    private readonly membershipsRepository:\n      Repository<Membership>,\n\n    \@InjectRepository(\n      MembershipProduct,\n    )\n    private readonly productsRepository:\n      Repository<MembershipProduct>,\n\n    \@InjectRepository(\n      MembershipTransaction,\n    )\n    private readonly transactionsRepository:\n      Repository<MembershipTransaction>,/s
' "$FILE"

echo ""
echo "==================================="
echo "Attendance Complete Imports Patched"
echo "==================================="
echo ""
