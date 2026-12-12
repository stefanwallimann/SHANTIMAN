#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 043B"
echo "REGISTRATION SERVICE LOGIC"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-registration-service-logic.sh

scripts/generators/create-registration-service-logic.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 043B installed"
echo ""

