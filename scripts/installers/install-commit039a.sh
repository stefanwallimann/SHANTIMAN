#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 039A"
echo "MEMBER SELF SERVICE FOUNDATION"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-member-selfservice-foundation.sh

scripts/generators/create-member-selfservice-foundation.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 039A installed"
echo ""

