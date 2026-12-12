#!/bin/bash

set -e

python3 << 'PY'
from pathlib import Path

#
# MemberPortalService erweitern
#

service_file = Path(
    "src/member-portal/member-portal.service.ts"
)

content = service_file.read_text()

if "getNotifications(" not in content:

    content = content.replace(
"""import { BookingsService }
  from '../bookings/bookings.service.js';""",
"""import { BookingsService }
  from '../bookings/bookings.service.js';

import { NotificationsService }
  from '../notifications/notifications.service.js';

import { AttendancesService }
  from '../attendances/attendances.service.js';"""
    )

    content = content.replace(
"""    private readonly bookingsService:
      BookingsService,""",
"""    private readonly bookingsService:
      BookingsService,

    private readonly notificationsService:
      NotificationsService,

    private readonly attendancesService:
      AttendancesService,"""
    )

    content = content.replace(
"""
}
""",
"""

  async getNotifications(
    tenantId: string,
    userId: string,
  ) {
    return this.notificationsService
      .findForUser(
        tenantId,
        userId,
      );
  }

  async getAttendances(
    tenantId: string,
    userId: string,
  ) {
    return this.attendancesService
      .findByUser(
        tenantId,
        userId,
      );
  }
}
"""
    )

service_file.write_text(content)

#
# MemberPortalController erweitern
#

controller_file = Path(
    "src/member-portal/member-portal.controller.ts"
)

content = controller_file.read_text()

if "Get('notifications')" not in content:

    content = content.replace(
"""
}
""",
"""

  @Get('notifications')
  getNotifications(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService
      .getNotifications(
        tenantId,
        userId,
      );
  }

  @Get('attendances')
  getAttendances(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService
      .getAttendances(
        tenantId,
        userId,
      );
  }
}
"""
    )

controller_file.write_text(content)

#
# MemberPortalModule erweitern
#

module_file = Path(
    "src/member-portal/member-portal.module.ts"
)

content = module_file.read_text()

if "NotificationsModule" not in content:

    content = content.replace(
"""import { BookingsModule }
  from '../bookings/bookings.module.js';""",
"""import { BookingsModule }
  from '../bookings/bookings.module.js';

import { NotificationsModule }
  from '../notifications/notifications.module.js';

import { AttendancesModule }
  from '../attendances/attendances.module.js';"""
    )

    content = content.replace(
"""    UsersModule,
    MembershipsModule,
    BookingsModule,""",
"""    UsersModule,
    MembershipsModule,
    BookingsModule,
    NotificationsModule,
    AttendancesModule,"""
    )

module_file.write_text(content)

print(
    "✅ Member dashboard endpoints added"
)
PY

