#!/bin/bash

set -e

FILE="src/users/users.service.ts"

cp "$FILE" "${FILE}.security-fix.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/users/users.service.ts"
)

content = file.read_text()

old = """
    return this.usersRepository.save(user);
"""

new = """
    const savedUser =
      await this.usersRepository.save(
        user,
      );

    const {
      passwordHash: _passwordHash,
      ...result
    } = savedUser;

    return result;
"""

if old not in content:
    print(
      "❌ Expected code block not found"
    )
    raise SystemExit(1)

content = content.replace(
    old,
    new,
)

file.write_text(content)

print(
  "✅ passwordHash leak fixed"
)
PY

