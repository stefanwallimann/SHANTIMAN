#!/bin/bash

echo ""
echo "========================================"
echo "MEMBER DASHBOARD ENDPOINTS"
echo "========================================"
echo ""

grep -n \
"notifications" \
src/member-portal/member-portal.controller.ts

echo ""

grep -n \
"attendances" \
src/member-portal/member-portal.controller.ts

echo ""

echo "Expected Endpoints:"

echo "GET /me/profile"
echo "GET /me/memberships"
echo "GET /me/bookings"
echo "GET /me/notifications"
echo "GET /me/attendances"

echo ""

echo "✅ Verification finished"

