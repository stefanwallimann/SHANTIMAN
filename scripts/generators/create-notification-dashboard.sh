#!/bin/bash

set -e

SERVICE="src/notifications/notifications.service.ts"
CONTROLLER="src/notifications/notifications.controller.ts"

cp "$SERVICE" "${SERVICE}.dashboard.bak"
cp "$CONTROLLER" "${CONTROLLER}.dashboard.bak"

python3 << 'PY'
from pathlib import Path

service = Path(
    "src/notifications/notifications.service.ts"
)

controller = Path(
    "src/notifications/notifications.controller.ts"
)

service_content = service.read_text()

if "getStats(" not in service_content:

    service_content = service_content.rstrip()

    insertion = """

  async getStats(
    tenantId: string,
  ) {

    const total =
      await this.repository.count({
        where: { tenantId },
      });

    const pending =
      await this.repository.count({
        where: {
          tenantId,
          status: 'PENDING' as never,
        },
      });

    const processing =
      await this.repository.count({
        where: {
          tenantId,
          status: 'PROCESSING' as never,
        },
      });

    const sent =
      await this.repository.count({
        where: {
          tenantId,
          status: 'SENT' as never,
        },
      });

    const read =
      await this.repository.count({
        where: {
          tenantId,
          status: 'READ' as never,
        },
      });

    const failed =
      await this.repository.count({
        where: {
          tenantId,
          status: 'FAILED' as never,
        },
      });

    return {
      total,
      pending,
      processing,
      sent,
      read,
      failed,
    };
  }

  async getRecent(
    tenantId: string,
  ) {

    return this.repository.find({
      where: {
        tenantId,
      },

      order: {
        createdAt: 'DESC',
      },

      take: 20,
    });
  }

  async getPending(
    tenantId: string,
  ) {

    return this.repository.find({
      where: {
        tenantId,
        status: 'PENDING' as never,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

  async getFailed(
    tenantId: string,
  ) {

    return this.repository.find({
      where: {
        tenantId,
        status: 'FAILED' as never,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

  async getByType(
    tenantId: string,
  ) {

    const rows =
      await this.repository
        .createQueryBuilder(
          'n',
        )
        .select(
          'n.type',
          'type',
        )
        .addSelect(
          'COUNT(*)',
          'count',
        )
        .where(
          'n.tenantId = :tenantId',
          { tenantId },
        )
        .groupBy(
          'n.type',
        )
        .getRawMany();

    return rows;
  }

"""

    service_content = (
        service_content[:-1]
        + insertion
        + "\n}\n"
    )

service.write_text(
    service_content
)

controller_content = controller.read_text()

if "@Get('stats')" not in controller_content:

    controller_content = controller_content.replace(
"""  @Permissions(
    'bookings.read',
  )
  @Patch(':id/read')""",
"""  @Permissions(
    'bookings.read',
  )
  @Get('stats')
  async stats(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getStats(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('recent')
  async recent(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getRecent(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('pending')
  async pending(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getPending(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('failed')
  async failed(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getFailed(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Get('by-type')
  async byType(

    @TenantId()
    tenantId: string,
  ) {

    return this.service.getByType(
      tenantId,
    );
  }

  @Permissions(
    'bookings.read',
  )
  @Patch(':id/read')"""
    )

controller.write_text(
    controller_content
)

print(
  "✅ Notification dashboard generated"
)
PY

