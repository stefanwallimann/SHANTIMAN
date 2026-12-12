#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 041"
echo "MEMBER BOOKING SELF SERVICE"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-member-booking-selfservice.sh

scripts/generators/create-member-booking-selfservice.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 041 installed"
echo ""

