#!/bin/bash

set -e

SERVICE="src/notifications/notifications.service.ts"
CONTROLLER="src/notifications/notifications.controller.ts"

cp "$SERVICE" "${SERVICE}.processor.bak"
cp "$CONTROLLER" "${CONTROLLER}.processor.bak"

python3 << 'PY'
from pathlib import Path

#
# Notifications Service
#

service = Path(
    "src/notifications/notifications.service.ts"
)

content = service.read_text()

if "processPendingNotifications(" not in content:

    insert = """

  async markProcessing(
    id: string,
    tenantId: string,
  ) {

    const notification =
      await this.repository.findOne({
        where: {
          id,
          tenantId,
        },
      });

    if (!notification) {
      return null;
    }

    notification.status =
      'PROCESSING' as never;

    return this.repository.save(
      notification,
    );
  }

  async processPendingNotifications(
    tenantId: string,
  ) {

    const pending =
      await this.repository.find({
        where: {
          tenantId,
          status: 'PENDING' as never,
        },

        order: {
          createdAt: 'ASC',
        },
      });

    let sent = 0;
    let failed = 0;

    for (
      const notification
      of pending
    ) {

      try {

        notification.status =
          'PROCESSING' as never;

        await this.repository.save(
          notification,
        );

        notification.status =
          'SENT' as never;

        notification.sentAt =
          new Date();

        await this.repository.save(
          notification,
        );

        sent++;

      } catch {

        notification.status =
          'FAILED' as never;

        await this.repository.save(
          notification,
        );

        failed++;
      }
    }

    return {
      processed:
        pending.length,
      sent,
      failed,
    };
  }

"""

    content = (
        content[:-2]
        + insert
        + "\n}\n"
    )

service.write_text(content)

#
# Controller
#

controller = Path(
    "src/notifications/notifications.controller.ts"
)

content = controller.read_text()

if "processNotifications(" not in content:

    content = content.replace(
        "  @Permissions(\n    'bookings.read',\n  )\n  @Patch(':id/read')",
        """  @Permissions(
    'bookings.read',
  )
  @Patch('process')
  async processNotifications(

    @TenantId()
    tenantId: string,
  ) {

    return this.service
      .processPendingNotifications(
        tenantId,
      );
  }

  @Permissions(
    'bookings.read',
  )
  @Patch(':id/read')"""
    )

controller.write_text(content)

print(
  "✅ Notification processor generated"
)
PY

