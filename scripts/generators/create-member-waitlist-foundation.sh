#!/bin/bash

set -e

python3 << 'PY'
from pathlib import Path

waitlists = Path(
    "src/waitlists/waitlists.service.ts"
)

content = waitlists.read_text()

if "async findByUser(" not in content:

    insert = """

  async findByUser(
    tenantId: string,
    userId: string,
  ) {
    return this.repository.find({
      where: {
        tenantId,
        userId,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

  async remove(
    id: string,
    tenantId: string,
  ) {

    const entry =
      await this.repository.findOne({
        where: {
          id,
          tenantId,
        },
      });

    if (!entry) {
      return null;
    }

    await this.repository.delete(
      id,
    );

    return {
      deleted: true,
    };
  }

"""

    content = content.replace(
        "  async create(",
        insert + "  async create("
    )

waitlists.write_text(content)

print(
    "✅ Waitlist foundation created"
)
PY

