#!/bin/bash

echo ""
echo "========================================"
echo "MEMBER PORTAL CHECK"
echo "========================================"
echo ""

grep -n \
"MemberPortalModule" \
src/app.module.ts

echo ""

find src/member-portal \
-type f \
| sort

echo ""

echo "Expected Endpoints:"

echo "GET /me/profile"
echo "GET /me/memberships"
echo "GET /me/bookings"

echo ""
echo "✅ Verification finished"

