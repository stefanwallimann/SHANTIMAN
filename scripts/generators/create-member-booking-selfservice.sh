#!/bin/bash

set -e

python3 << 'PY'
from pathlib import Path

#
# MemberPortalService
#

service_file = Path(
    "src/member-portal/member-portal.service.ts"
)

content = service_file.read_text()

if "createBooking(" not in content:

    content = content.replace(
"""
}
""",
"""

  async createBooking(
    dto: any,
    tenantId: string,
    userId: string,
  ) {
    return this.bookingsService.create(
      dto,
      tenantId,
      userId,
    );
  }

  async cancelBooking(
    bookingId: string,
    tenantId: string,
  ) {
    return this.bookingsService.cancel(
      bookingId,
      tenantId,
    );
  }
}
"""
    )

service_file.write_text(content)

#
# Controller Imports
#

controller_file = Path(
    "src/member-portal/member-portal.controller.ts"
)

content = controller_file.read_text()

if "@Post('bookings')" not in content:

    content = content.replace(
"""  UseGuards,""",
"""  UseGuards,
  Post,
  Delete,
  Body,
  Param,"""
    )

    content = content.replace(
"""import { MemberPortalService }
  from './member-portal.service.js';""",
"""import { MemberPortalService }
  from './member-portal.service.js';

import { CreateBookingDto }
  from '../bookings/dto/create-booking.dto.js';"""
    )

    content = content.replace(
"""
}
""",
"""

  @Post('bookings')
  createBooking(
    @Body()
    dto: CreateBookingDto,

    @TenantId()
    tenantId: string,

    @UserId()
    userId: string,
  ) {
    return this.memberPortalService
      .createBooking(
        dto,
        tenantId,
        userId,
      );
  }

  @Delete('bookings/:id')
  cancelBooking(
    @Param('id')
    bookingId: string,

    @TenantId()
    tenantId: string,
  ) {
    return this.memberPortalService
      .cancelBooking(
        bookingId,
        tenantId,
      );
  }
}
"""
    )

controller_file.write_text(content)

print(
    "✅ Booking self-service added"
)
PY

