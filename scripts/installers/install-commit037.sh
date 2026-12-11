#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 037"
echo "NOTIFICATION OPERATIONS DASHBOARD"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-notification-dashboard.sh

scripts/generators/create-notification-dashboard.sh

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "========================================"
echo "COMMIT 037 INSTALLED"
echo "========================================"
echo ""

echo "Available Endpoints:"
echo ""

echo "GET /notifications/stats"
echo "GET /notifications/recent"
echo "GET /notifications/pending"
echo "GET /notifications/failed"
echo "GET /notifications/by-type"

echo ""

