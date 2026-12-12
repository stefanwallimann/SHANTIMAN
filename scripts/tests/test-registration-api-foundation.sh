#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION API FOUNDATION"
echo "========================================"
echo ""

grep -n \
"Post('request')" \
src/registration/registration.controller.ts

echo ""

grep -n \
"RegistrationRequestDto" \
src/registration/registration.controller.ts

echo ""

find src/registration \
-type f \
| sort

echo ""

echo "Expected Endpoint:"

echo "POST /registration/request"

echo ""

echo "✅ Verification finished"

