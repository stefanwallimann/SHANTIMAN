#!/bin/bash

FILE="src/waitlists/waitlists.service.ts"

cp "$FILE" "${FILE}.post.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/waitlists/waitlists.service.ts"
)

content = file.read_text()

if "CreateWaitlistDto" not in content:

    content = content.replace(
"""import {
  Waitlist,
} from './entities/waitlist.entity.js';""",
"""import {
  Waitlist,
} from './entities/waitlist.entity.js';

import {
  CreateWaitlistDto,
} from './dto/create-waitlist.dto.js';"""
)

method = """

  async create(
    dto: CreateWaitlistDto,
    tenantId: string,
  ) {

    const count =
      await this.repository.count({
        where: {
          tenantId,
          sessionId:
            dto.sessionId,
        },
      });

    const entry =
      this.repository.create({

        tenantId,

        sessionId:
          dto.sessionId,

        userId:
          dto.userId,

        position:
          count + 1,
      });

    return this.repository.save(
      entry,
    );
  }

"""

if "async create(" not in content:

    content = content.rstrip()
    content = content[:-1] + method + "\n}\n"

file.write_text(content)

print(
  "✅ Waitlist create service added"
)
PY

