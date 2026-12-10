#!/bin/bash

cp src/attendances/attendances.service.ts \
   src/attendances/attendances.service.ts.constructor.bak

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/attendances/attendances.service.ts"
)

content = file.read_text()

start = content.find("constructor(")

if start == -1:
    raise SystemExit(
        "constructor() not found"
    )

end = content.find(") {}", start)

if end == -1:
    raise SystemExit(
        "constructor end not found"
    )

end += 4

new_constructor = """
constructor(
    @InjectRepository(
      Attendance,
    )
    private readonly attendancesRepository:
      Repository<Attendance>,

    @InjectRepository(
      Booking,
    )
    private readonly bookingsRepository:
      Repository<Booking>,

    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      MembershipProduct,
    )
    private readonly productsRepository:
      Repository<MembershipProduct>,

    @InjectRepository(
      MembershipTransaction,
    )
    private readonly transactionsRepository:
      Repository<MembershipTransaction>,
  ) {}
"""

content = (
    content[:start]
    + new_constructor
    + content[end:]
)

file.write_text(content)

print("✅ Constructor patched")
PY

echo ""
echo "================================"
echo "Constructor Fix Applied"
echo "================================"
echo ""

