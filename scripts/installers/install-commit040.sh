#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 040"
echo "MEMBER DASHBOARD EXTENSIONS"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-member-dashboard-extensions.sh

scripts/generators/create-member-dashboard-extensions.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 040 foundation installed"
echo ""

