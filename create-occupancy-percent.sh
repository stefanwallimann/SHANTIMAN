#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" "${FILE}.occupancy-percent.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

old = """
      .addSelect(
        'AVG(s.max_participants)',
        'capacity',
      )
"""

new = """
      .addSelect(
        'AVG(s.max_participants)',
        'capacity',
      )

      .addSelect(
        'ROUND((COUNT(a.id)::numeric / NULLIF(AVG(s.max_participants),0)::numeric) * 100, 2)',
        'occupancyPercent',
      )
"""

if old in content:
    content = content.replace(
        old,
        new,
    )

file.write_text(content)

print(
    "✅ Occupancy percent added"
)
PY

