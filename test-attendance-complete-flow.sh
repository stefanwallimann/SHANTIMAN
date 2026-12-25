#!/bin/bash

set -e

BASE_URL="http://localhost:3000"

EMAIL="admin@shantiman.local"
if [ -z "$SHANTIMAN_ADMIN_PASSWORD" ]; then
  echo "SHANTIMAN_ADMIN_PASSWORD is not set" >&2
  exit 1
fi
PASSWORD="$SHANTIMAN_ADMIN_PASSWORD"

ATTENDANCE_ID="$1"
MEMBERSHIP_ID="$2"

if [ -z "$ATTENDANCE_ID" ]; then
  echo "Usage:"
  echo "./test-attendance-complete-flow.sh <attendance-id> <membership-id>"
  exit 1
fi

echo ""
echo "========================================="
echo "LOGIN"
echo "========================================="
echo ""

TOKEN=$(
curl -s \
-X POST \
"$BASE_URL/auth/login" \
-H "Content-Type: application/json" \
-d "{
  \"email\":\"$EMAIL\",
  \"password\":\"$PASSWORD\"
}" \
| jq -r '.access_token'
)

if [ "$TOKEN" = "null" ] || [ -z "$TOKEN" ]; then
  echo "❌ Login failed"
  exit 1
fi

echo "✅ JWT acquired"

echo ""
echo "========================================="
echo "CHECK IN"
echo "========================================="
echo ""

curl -s \
-X PATCH \
"$BASE_URL/attendances/$ATTENDANCE_ID/check-in" \
-H "Authorization: Bearer $TOKEN" \
-H "Content-Type: application/json" \
| jq

echo ""
echo "========================================="
echo "COMPLETE"
echo "========================================="
echo ""

curl -s \
-X PATCH \
"$BASE_URL/attendances/$ATTENDANCE_ID/complete" \
-H "Authorization: Bearer $TOKEN" \
-H "Content-Type: application/json" \
| jq

if [ -n "$MEMBERSHIP_ID" ]; then

  echo ""
  echo "========================================="
  echo "USAGE COUNT"
  echo "========================================="
  echo ""

  curl -s \
  "$BASE_URL/attendances/usage/$MEMBERSHIP_ID" \
  -H "Authorization: Bearer $TOKEN" \
  | jq

fi

echo ""
echo "✅ Flow finished"
echo ""

