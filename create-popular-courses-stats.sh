#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.popular-courses.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

snippet = """

  async getPopularCourses(
    tenantId: string,
  ) {

    return this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'course_sessions',
        's',
        's.id = a.session_id',
      )

      .innerJoin(
        'courses',
        'c',
        'c.id = s.course_id',
      )

      .select(
        'c.id',
        'courseId',
      )

      .addSelect(
        'c.title',
        'title',
      )

      .addSelect(
        'COUNT(*)',
        'attendances',
      )

      .where(
        'a.tenant_id = :tenantId',
        { tenantId },
      )

      .groupBy(
        'c.id',
      )

      .addGroupBy(
        'c.title',
      )

      .orderBy(
        'attendances',
        'DESC',
      )

      .limit(10)

      .getRawMany();
  }

"""

content = content.rstrip()
content = content[:-1] + snippet + "\n}\n"

file.write_text(content)

print(
  "✅ Popular courses analytics added"
)
PY

