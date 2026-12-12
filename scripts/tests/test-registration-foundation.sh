#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION FOUNDATION"
echo "========================================"
echo ""

find src/registration \
-type f \
| sort

echo ""

grep -n \
"RegistrationStatus" \
src/registration/entities/registration-request.entity.ts

echo ""

echo "Expected Files:"

echo "registration.module.ts"
echo "registration.service.ts"
echo "registration-status.enum.ts"
echo "registration-request.entity.ts"

echo ""

echo "✅ Verification finished"

