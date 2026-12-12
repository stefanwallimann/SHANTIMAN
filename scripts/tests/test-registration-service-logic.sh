#!/bin/bash

echo ""
echo "========================================"
echo "REGISTRATION SERVICE LOGIC"
echo "========================================"
echo ""

grep -n \
"createRequest" \
src/registration/registration.service.ts

echo ""

grep -n \
"findByToken" \
src/registration/registration.service.ts

echo ""

grep -n \
"markCompleted" \
src/registration/registration.service.ts

echo ""

echo "✅ Verification finished"

