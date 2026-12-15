#!/bin/bash
set -e

ENTITY="src/memberships/entities/membership.entity.ts"

cp "$ENTITY" "${ENTITY}.bak"

python3 << 'PY'
from pathlib import Path

p = Path(
  "src/memberships/entities/membership.entity.ts"
)

text = p.read_text()

if "ManyToOne" not in text:

    text = text.replace(
"""  UpdateDateColumn,
} from 'typeorm';
""",
"""  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import {
  MembershipProduct,
} from './membership-product.entity.js';
"""
    )

    text = text.replace(
"""  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
""",
"""  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;

  @ManyToOne(
    () => MembershipProduct,
    {
      nullable: true,
    },
  )
  @JoinColumn({
    name: 'membership_product_id',
  })
  product?: MembershipProduct;
"""
    )

p.write_text(text)

print("membership relation added")
PY

echo ""
echo "DONE"
