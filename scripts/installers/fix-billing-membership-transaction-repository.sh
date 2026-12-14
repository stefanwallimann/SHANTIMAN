#!/bin/bash
set -e

echo ""
echo "========================================"
echo "FIX BILLING MODULE"
echo "MembershipTransactionRepository"
echo "========================================"

MODULE="src/billing/billing.module.ts"

cp "$MODULE" "${MODULE}.bak"

python3 << 'PY'
from pathlib import Path

module = Path(
    "src/billing/billing.module.ts"
)

text = module.read_text()

if "MembershipTransaction" not in text:

    text = text.replace(
"""import {
  Membership,
} from '../memberships/entities/membership.entity.js';
""",
"""import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';
"""
    )

    text = text.replace(
"""      MembershipProduct,
      Membership,
    ]),
""",
"""      MembershipProduct,
      Membership,
      MembershipTransaction,
    ]),
"""
    )

module.write_text(text)

print("billing.module.ts patched")
PY

echo ""
echo "========================================"
echo "DONE"
echo "========================================"

echo ""
echo "Next:"
echo ""

echo "npm run start"

