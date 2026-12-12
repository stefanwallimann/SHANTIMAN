#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 044A"
echo "REGISTRATION API FOUNDATION"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-registration-api-foundation.sh

scripts/generators/create-registration-api-foundation.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 044A installed"
echo ""

