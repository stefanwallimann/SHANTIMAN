#!/bin/bash

echo ""
echo "========================================"
echo "MEMBER DASHBOARD EXTENSIONS"
echo "========================================"
echo ""

grep -n \
"findByUser" \
src/attendances/attendances.service.ts

echo ""

grep -n \
"findForUser" \
src/notifications/notifications.service.ts

echo ""

echo "Expected Endpoints:"

echo "GET /me/notifications"
echo "GET /me/attendances"

echo ""

echo "✅ Verification finished"

