#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 040B"
echo "MEMBER DASHBOARD ENDPOINTS"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-member-dashboard-readendpoints.sh

scripts/generators/create-member-dashboard-readendpoints.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 040B installed"
echo ""

