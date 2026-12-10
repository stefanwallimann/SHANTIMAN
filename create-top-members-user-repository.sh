#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.userstats.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

if "User," not in content:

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
"""private readonly sessionsRepository:
      Repository<CourseSession>,""",
"""private readonly sessionsRepository:
      Repository<CourseSession>,

    @InjectRepository(
      User,
    )
    private readonly usersRepository:
      Repository<User>,"""
)

file.write_text(content)

print(
  "✅ User repository added"
)
PY

