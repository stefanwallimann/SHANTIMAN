#!/bin/bash

FILE="src/attendances/attendances.module.ts"

cp "$FILE" "${FILE}.user-fix.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.module.ts"
)

content = file.read_text()

# kaputter CourseSession Import

broken = """
import {
  CourseSession,

      User,
} from '../course-sessions/entities/course-session.entity.js';
"""

fixed = """
import {
  CourseSession,
} from '../course-sessions/entities/course-session.entity.js';
"""

content = content.replace(
    broken,
    fixed,
)

file.write_text(content)

print(
    "✅ User import repaired"
)
PY

