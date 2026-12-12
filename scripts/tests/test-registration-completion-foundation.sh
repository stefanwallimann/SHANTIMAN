#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION COMPLETION FOUNDATION"
echo "========================================"
echo ""

grep -n \
"Get(':token')" \
src/registration/registration.controller.ts

echo ""

grep -n \
"Post('complete')" \
src/registration/registration.controller.ts

echo ""

find src/registration/dto \
-type f \
| sort

echo ""

echo "Expected Endpoints:"

echo "GET  /registration/:token"
echo "POST /registration/complete"

echo ""

echo "✅ Verification finished"

