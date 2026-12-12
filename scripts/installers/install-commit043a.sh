#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 043A"
echo "REGISTRATION FOUNDATION"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-registration-foundation.sh

scripts/generators/create-registration-foundation.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 043A installed"
echo ""

