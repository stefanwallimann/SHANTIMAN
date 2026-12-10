#!/bin/bash

FILE="src/attendances/attendances.module.ts"

cp "$FILE" "${FILE}.broken-imports.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.module.ts"
)

content = file.read_text()

old = """
import {
  MembershipTransaction,

      Course,
      CourseSession,
} from '../memberships/entities/membership-transaction.entity.js';
"""

new = """
import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';
"""

content = content.replace(old, new)

file.write_text(content)

print(
    "✅ Broken MembershipTransaction import fixed"
)
PY

echo ""
echo "================================"
echo "Attendance Module Import Fixed"
echo "================================"
echo ""

