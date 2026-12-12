#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 044A.1"
echo "REGISTRATION CONSENTS"
echo "========================================"
echo ""

chmod +x \
scripts/generators/extend-registration-dto-consents.sh

scripts/generators/extend-registration-dto-consents.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Registration consents installed"
echo ""

