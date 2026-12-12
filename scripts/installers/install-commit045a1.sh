#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 045A.1"
echo "REGISTRATION INTEGRATION"
echo "========================================"
echo ""

chmod +x \
scripts/generators/integrate-registration-module.sh

scripts/generators/integrate-registration-module.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 045A.1 installed"
echo ""

