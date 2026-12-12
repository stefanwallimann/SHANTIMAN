#!/bin/bash

TOKEN=$(./scripts/tests/get-token.sh)

echo ""
echo "========================================"
echo "NOTIFICATION PROCESS TEST"
echo "========================================"
echo ""

echo "BEFORE"
echo ""

curl -s \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/stats

echo ""
echo ""
echo "PROCESS"
echo ""

curl -s \
-X PATCH \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/process

echo ""
echo ""
echo "AFTER"
echo ""

curl -s \
-H "Authorization: Bearer $TOKEN" \
http://localhost:3000/notifications/stats

echo ""
echo ""
echo "========================================"
echo "DONE"
echo "========================================"

