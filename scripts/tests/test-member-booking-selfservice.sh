#!/bin/bash

echo ""
echo "========================================"
echo "MEMBER BOOKING SELF SERVICE"
echo "========================================"
echo ""

grep -n \
"Post('bookings')" \
src/member-portal/member-portal.controller.ts

echo ""

grep -n \
"Delete('bookings/:id')" \
src/member-portal/member-portal.controller.ts

echo ""

echo "Expected Endpoints:"

echo "POST   /me/bookings"
echo "DELETE /me/bookings/:id"

echo ""

echo "✅ Verification finished"

