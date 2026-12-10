#!/bin/bash

BASE_URL="http://localhost:3000"

JWT="PASTE_JWT_HERE"

MEMBERSHIP_ID="PASTE_MEMBERSHIP_ID_HERE"

curl -s \
"$BASE_URL/attendances/usage/$MEMBERSHIP_ID" \
-H "Authorization: Bearer $JWT" \
| jq
