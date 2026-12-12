#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 044B"
echo "REGISTRATION REQUEST API"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-registration-request-integration.sh

scripts/generators/create-registration-request-integration.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 044B installed"
echo ""

