#!/bin/bash

FILE="src/attendances/attendances.service.ts"

cp "$FILE" \
"${FILE}.period-enforcement.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

old = """
          this.getCurrentMonthStart(),
"""

new = """
          this.getUsagePeriodStart(
            product.usagePeriod ??
            'MONTH',
          ),
"""

content = content.replace(
    old,
    new,
)

file.write_text(content)

print(
  "✅ FLEX usage period enforced"
)
PY

