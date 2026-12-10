#!/bin/bash

FILE="src/attendances/attendances.module.ts"

cp "$FILE" "${FILE}.analytics.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.module.ts"
)

content = file.read_text()

if "course.entity.js" not in content:

    content = content.replace(
"""import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';""",
"""import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';

import {
  Course,
} from '../courses/entities/course.entity.js';

import {
  CourseSession,
} from '../course-sessions/entities/course-session.entity.js';"""
)

content = content.replace(
"""MembershipTransaction,""",
"""MembershipTransaction,

      Course,
      CourseSession,"""
)

file.write_text(content)

print(
  "✅ Attendance analytics entities registered"
)
PY

