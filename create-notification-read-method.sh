#!/bin/bash

FILE="src/notifications/notifications.service.ts"

cp "$FILE" "${FILE}.read.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/notifications/notifications.service.ts"
)

content = file.read_text()

method = """

  async markRead(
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
      'READ' as never;

    return this.repository.save(
      notification,
    );
  }

"""

if "async markRead(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ markRead added"
)
PY

