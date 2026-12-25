#!/bin/bash

echo ""
echo "========================================"
echo "SHANTIMAN SYSTEM HEALTH CHECK"
echo "========================================"
echo ""

#
# Build
#

echo "[1/8] Build"

npm run build >/dev/null 2>&1

if [ $? -eq 0 ]
then
  echo "✅ Build OK"
else
  echo "❌ Build FAILED"
fi

echo ""

#
# Login
#

echo "[2/8] Login"

TOKEN=$(./scripts/tests/get-token.sh)

if [ -n "$TOKEN" ]
then
  echo "✅ Login OK"
else
  echo "❌ Login FAILED"
fi

echo ""

#
# JWT Size
#

echo "[3/8] JWT"

echo "JWT Length: ${#TOKEN}"

echo ""

#
# Notification Dashboard
#

echo "[4/8] Dashboard"

curl -s \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/stats

echo ""
echo ""

#
# Notification Types
#

echo "[5/8] Notification Types"

curl -s \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/by-type

echo ""
echo ""

#
# Recent Notifications
#

echo "[6/8] Recent Notifications"

curl -s \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/recent

echo ""
echo ""

#
# Security
#

echo "[7/8] Security Check"

if curl -s \
-X POST \
-H "Content-Type: application/json" \
-d '{
  "email":"security-check@local",
  "password":"'"$(node -p 'crypto.randomUUID()')"'",
  "firstName":"Security",
  "lastName":"Check"
}' \
http://localhost:3000/users \
| grep -q passwordHash
then
  echo "❌ passwordHash exposed"
else
  echo "✅ passwordHash hidden"
fi

echo ""

#
# Routing
#

echo "[8/8] Endpoint Smoke Test"

for ENDPOINT in \
notifications/stats \
notifications/recent \
notifications/pending \
notifications/failed \
notifications/by-type
do

  CODE=$(curl -s \
    -o /dev/null \
    -w "%{http_code}" \
    -H "Authorization: Bearer $TOKEN" \
    http://localhost:3000/$ENDPOINT)

  echo "$ENDPOINT -> $CODE"

done

#
# Notification Processing
#

echo "[9/9] Notification Processing"

echo ""
echo "Before:"

curl -s \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/stats

echo ""
echo ""

echo "Process:"

curl -s \
-X PATCH \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/process

echo ""
echo ""

echo "After:"

curl -s \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/stats

echo ""
echo ""

PROCESS_CODE=$(curl -s \
-o /dev/null \
-w "%{http_code}" \
-X PATCH \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/process)

if [ "$PROCESS_CODE" = "200" ]
then
  echo "✅ Notification Processing OK"
else
  echo "❌ Notification Processing FAILED ($PROCESS_CODE)"
fi

echo ""


echo ""
echo "========================================"
echo "END OF REPORT"
echo "========================================"

