#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION INTEGRATION"
echo "========================================"
echo ""

grep -n \
"RegistrationModule" \
src/app.module.ts

echo ""

grep -n \
"RegistrationRequest" \
src/app.module.ts

echo ""

echo "✅ Verification finished"

