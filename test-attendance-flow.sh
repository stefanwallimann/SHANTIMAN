#!/bin/bash

BASE_URL="http://localhost:3000"

JWT="PASTE_JWT_HERE"

ATTENDANCE_ID="PASTE_ATTENDANCE_ID_HERE"

echo ""
echo "================================="
echo "CHECK IN"
echo "================================="
echo ""

curl -s \
-X PATCH \
"$BASE_URL/attendances/$ATTENDANCE_ID/check-in" \
-H "Authorization: Bearer $JWT" \
-H "Content-Type: application/json" | jq

echo ""
echo "================================="
echo "COMPLETE"
echo "================================="
echo ""

curl -s \
-X PATCH \
"$BASE_URL/attendances/$ATTENDANCE_ID/complete" \
-H "Authorization: Bearer $JWT" \
-H "Content-Type: application/json" | jq

echo ""
