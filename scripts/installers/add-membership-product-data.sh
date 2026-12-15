#!/bin/bash
set -e

SERVICE="src/memberships/memberships.service.ts"

cp "$SERVICE" "${SERVICE}.bak"

python3 << 'PY'
from pathlib import Path

p = Path(
    "src/memberships/memberships.service.ts"
)

text = p.read_text()

old = """    return this.membershipsRepository.find({
      where: {
        tenantId,
        userId,
      },

      order: {
        createdAt: 'DESC',
      },
    });"""

new = """    return this.membershipsRepository.find({
      where: {
        tenantId,
        userId,
      },

      relations: {
        product: true,
      },

      order: {
        createdAt: 'DESC',
      },
    });"""

if "relations: {\n        product: true," not in text:
    text = text.replace(old, new)

p.write_text(text)

print("findByUser patched")
PY

echo ""
echo "==================================="
echo "MEMBERSHIP PRODUCT RELATION ADDED"
echo "==================================="
echo ""
echo "Run:"
echo ""
echo "npm run test"
