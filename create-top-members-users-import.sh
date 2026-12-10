#!/bin/bash

FILE="src/attendances/attendances.module.ts"

cp "$FILE" "${FILE}.users.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.module.ts"
)

content = file.read_text()

if "../users/entities/user.entity.js" not in content:

    content = content.replace(
"""import {
  CourseSession,
} from '../course-sessions/entities/course-session.entity.js';""",
"""import {
  CourseSession,
} from '../course-sessions/entities/course-session.entity.js';

import {
  User,
} from '../users/entities/user.entity.js';"""
)

content = content.replace(
"""CourseSession,""",
"""CourseSession,

      User,"""
)

file.write_text(content)

print("✅ User entity registered")
PY

