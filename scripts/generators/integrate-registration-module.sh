#!/bin/bash

set -e

python3 << 'PY'
from pathlib import Path

app_module = Path(
    "src/app.module.ts"
)

content = app_module.read_text()

#
# RegistrationRequest Entity Import
#

if "RegistrationRequest" not in content:

    content = content.replace(
"""import {
  Notification,
} from './notifications/entities/notification.entity.js';""",
"""import {
  Notification,
} from './notifications/entities/notification.entity.js';

import {
  RegistrationRequest,
} from './registration/entities/registration-request.entity.js';"""
    )

#
# RegistrationModule Import
#

if "RegistrationModule" not in content:

    content = content.replace(
"""import { AttendancesModule }
  from './attendances/attendances.module.js';""",
"""import { AttendancesModule }
  from './attendances/attendances.module.js';

import { RegistrationModule }
  from './registration/registration.module.js';"""
    )

#
# Entity Registrierung
#

if "RegistrationRequest," not in content:

    content = content.replace(
"""        Attendance,
        Notification,""",
"""        Attendance,
        Notification,
        RegistrationRequest,"""
    )

#
# Modul Registrierung
#

if "RegistrationModule," not in content:

    content = content.replace(
"""    NotificationsModule,
    RemindersModule,
    MemberPortalModule,""",
"""    NotificationsModule,
    RemindersModule,
    RegistrationModule,
    MemberPortalModule,"""
    )

app_module.write_text(content)

print(
    "✅ AppModule updated"
)
PY

echo "✅ Registration integration complete"

