#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 045A.2"
echo "REGISTRATION DEPENDENCIES"
echo "========================================"
echo ""

chmod +x \
scripts/generators/add-registration-dependencies.sh

scripts/generators/add-registration-dependencies.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 045A.2 installed"
echo ""

