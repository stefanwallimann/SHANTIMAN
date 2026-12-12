#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 042B"
echo "MEMBER WAITLIST ENDPOINTS"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-member-waitlist-endpoints.sh

scripts/generators/create-member-waitlist-endpoints.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 042B installed"
echo ""

