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

if "getWaitlist(" not in content:

    content = content.replace(
"""import { AttendancesService }
  from '../attendances/attendances.service.js';""",
"""import { AttendancesService }
  from '../attendances/attendances.service.js';

import { WaitlistsService }
  from '../waitlists/waitlists.service.js';"""
    )

    content = content.replace(
"""    private readonly attendancesService:
      AttendancesService,""",
"""    private readonly attendancesService:
      AttendancesService,

    private readonly waitlistsService:
      WaitlistsService,"""
    )

    content = content.replace(
"""
}
""",
"""

  async getWaitlist(
    tenantId: string,
    userId: string,
  ) {
    return this.waitlistsService.findByUser(
      tenantId,
      userId,
    );
  }

  async joinWaitlist(
    dto: any,
    tenantId: string,
  ) {
    return this.waitlistsService.create(
      dto,
      tenantId,
    );
  }

  async leaveWaitlist(
    id: string,
    tenantId: string,
  ) {
    return this.waitlistsService.remove(
      id,
      tenantId,
    );
  }
}
"""
    )

service_file.write_text(content)

#
# Controller erweitern
#

controller_file = Path(
    "src/member-portal/member-portal.controller.ts"
)

content = controller_file.read_text()

if "@Get('waitlist')" not in content:

    content = content.replace(
"""import { CreateBookingDto }
  from '../bookings/dto/create-booking.dto.js';""",
"""import { CreateBookingDto }
  from '../bookings/dto/create-booking.dto.js';

import { CreateWaitlistDto }
  from '../waitlists/dto/create-waitlist.dto.js';"""
    )

    content = content.replace(
"""
}
""",
"""

  @Get('waitlist')
  getWaitlist(
    @TenantId() tenantId: string,
    @UserId() userId: string,
  ) {
    return this.memberPortalService
      .getWaitlist(
        tenantId,
        userId,
      );
  }

  @Post('waitlist')
  joinWaitlist(
    @Body()
    dto: CreateWaitlistDto,

    @TenantId()
    tenantId: string,
  ) {
    return this.memberPortalService
      .joinWaitlist(
        dto,
        tenantId,
      );
  }

  @Delete('waitlist/:id')
  leaveWaitlist(
    @Param('id')
    id: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.memberPortalService
      .leaveWaitlist(
        id,
        tenantId,
      );
  }
}
"""
    )

controller_file.write_text(content)

#
# Module erweitern
#

module_file = Path(
    "src/member-portal/member-portal.module.ts"
)

content = module_file.read_text()

if "WaitlistsModule" not in content:

    content = content.replace(
"""import { AttendancesModule }
  from '../attendances/attendances.module.js';""",
"""import { AttendancesModule }
  from '../attendances/attendances.module.js';

import { WaitlistsModule }
  from '../waitlists/waitlists.module.js';"""
    )

    content = content.replace(
"""    NotificationsModule,
    AttendancesModule,""",
"""    NotificationsModule,
    AttendancesModule,
    WaitlistsModule,"""
    )

module_file.write_text(content)

print(
    "✅ Waitlist endpoints added"
)
PY

