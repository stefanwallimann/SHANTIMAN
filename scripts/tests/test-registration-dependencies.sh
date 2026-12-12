#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION DEPENDENCIES"
echo "========================================"
echo ""

grep -n \
"UsersModule" \
src/registration/registration.module.ts

echo ""

grep -n \
"TenantUser" \
src/registration/registration.module.ts

echo ""

grep -n \
"UsersService" \
src/registration/registration.service.ts

echo ""

echo "✅ Verification finished"

