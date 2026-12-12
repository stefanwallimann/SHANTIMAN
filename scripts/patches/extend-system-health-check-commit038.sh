#!/bin/bash

set -e

FILE="scripts/tests/system-health-check.sh"

cp "$FILE" "${FILE}.pre-commit038"

python3 << 'PY'
from pathlib import Path

file = Path(
    "scripts/tests/system-health-check.sh"
)

content = file.read_text()

if "[9/9] Notification Processing" in content:
    print(
        "✅ Health Check already extended"
    )
    raise SystemExit(0)

marker = """
echo ""
echo "========================================"
echo "END OF REPORT"
echo "========================================"
"""

addition = """
#
# Notification Processing
#

echo "[9/9] Notification Processing"

echo ""
echo "Before:"

curl -s \\
-H "Authorization: Bearer $TOKEN" \\
http://localhost:3000/notifications/stats

echo ""
echo ""

echo "Process:"

curl -s \\
-X PATCH \\
-H "Authorization: Bearer $TOKEN" \\
http://localhost:3000/notifications/process

echo ""
echo ""

echo "After:"

curl -s \\
-H "Authorization: Bearer $TOKEN" \\
http://localhost:3000/notifications/stats

echo ""
echo ""

PROCESS_CODE=$(curl -s \\
-o /dev/null \\
-w "%{http_code}" \\
-X PATCH \\
-H "Authorization: Bearer $TOKEN" \\
http://localhost:3000/notifications/process)

if [ "$PROCESS_CODE" = "200" ]
then
  echo "✅ Notification Processing OK"
else
  echo "❌ Notification Processing FAILED ($PROCESS_CODE)"
fi

echo ""

""" + marker

content = content.replace(
    marker,
    addition
)

file.write_text(content)

print(
    "✅ Health Check extended for Commit 038"
)
PY

