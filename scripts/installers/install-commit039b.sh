#!/bin/bash

set -e

echo ""
echo "========================================"
echo "COMMIT 039B"
echo "MEMBER PORTAL MODULE"
echo "========================================"
echo ""

chmod +x \
scripts/generators/create-member-portal-module.sh

scripts/generators/create-member-portal-module.sh

echo ""
echo "========================================"
echo "PATCH APP MODULE"
echo "========================================"
echo ""

python3 << 'PY'
from pathlib import Path

app_module = Path(
    "src/app.module.ts"
)

content = app_module.read_text()

import_line = """
import { MemberPortalModule }
  from './member-portal/member-portal.module.js';
"""

if "MemberPortalModule" not in content:
    content = content.replace(
        "import { AttendancesModule }",
        import_line + "\nimport { AttendancesModule }"
    )

if "MemberPortalModule," not in content:
    content = content.replace(
        "    RemindersModule,",
        """    RemindersModule,
    MemberPortalModule,"""
    )

app_module.write_text(content)

print(
    "✅ AppModule patched"
)
PY

echo ""
echo "========================================"
echo "BUILD CHECK"
echo "========================================"
echo ""

npm run build

echo ""
echo "✅ Commit 039B installed"
echo ""

