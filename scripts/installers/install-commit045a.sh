#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 045A"
echo "REGISTRATION COMPLETION FOUNDATION"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-registration-completion-foundation.sh

scripts/generators/create-registration-completion-foundation.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 045A installed"
echo ""

