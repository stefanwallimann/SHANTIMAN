#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION REQUEST API"
echo "========================================"
echo ""

grep -n \
"acceptedTerms" \
src/registration/registration.controller.ts

echo ""

grep -n \
"acceptedPrivacyPolicy" \
src/registration/registration.controller.ts

echo ""

grep -n \
"createRequest" \
src/registration/registration.controller.ts

echo ""

echo "Expected Endpoint:"

echo "POST /registration/request"

echo ""

echo "✅ Verification finished"

