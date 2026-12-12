#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION CONSENTS"
echo "========================================"
echo ""

grep -n \
"acceptedTerms" \
src/registration/dto/registration-request.dto.ts

echo ""

grep -n \
"acceptedPrivacyPolicy" \
src/registration/dto/registration-request.dto.ts

echo ""

echo "✅ Verification finished"

