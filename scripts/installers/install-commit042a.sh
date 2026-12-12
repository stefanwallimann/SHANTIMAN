#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 042A"
echo "MEMBER WAITLIST FOUNDATION"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-member-waitlist-foundation.sh

scripts/generators/create-member-waitlist-foundation.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 042A installed"
echo ""

