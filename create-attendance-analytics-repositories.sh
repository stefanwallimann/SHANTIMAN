#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.analytics.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

if "CourseSession" not in content:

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
"""private readonly transactionsRepository:
      Repository<MembershipTransaction>,""",
"""private readonly transactionsRepository:
      Repository<MembershipTransaction>,

    @InjectRepository(
      Course,
    )
    private readonly coursesRepository:
      Repository<Course>,

    @InjectRepository(
      CourseSession,
    )
    private readonly sessionsRepository:
      Repository<CourseSession>,"""
)

file.write_text(content)

print(
  "✅ Analytics repositories injected"
)
PY

