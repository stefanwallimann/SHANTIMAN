#!/bin/bash

echo ""
echo "========================================"
echo "MEMBER WAITLIST ENDPOINTS"
echo "========================================"
echo ""

grep -n \
"waitlist" \
src/member-portal/member-portal.controller.ts

echo ""

echo "Expected Endpoints:"

echo "GET    /me/waitlist"
echo "POST   /me/waitlist"
echo "DELETE /me/waitlist/:id"

echo ""

echo "✅ Verification finished"

