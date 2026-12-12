#!/bin/bash

echo ""
echo "========================================"
echo "WAITLIST FOUNDATION"
echo "========================================"
echo ""

grep -n \
"findByUser" \
src/waitlists/waitlists.service.ts

echo ""

grep -n \
"async remove" \
src/waitlists/waitlists.service.ts

echo ""

echo "✅ Verification finished"

