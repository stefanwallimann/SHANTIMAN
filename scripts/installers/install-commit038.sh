#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 038"
echo "NOTIFICATION PROCESSING PIPELINE"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-notification-processor.sh

scripts/generators/create-notification-processor.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 038 installed"
echo ""

