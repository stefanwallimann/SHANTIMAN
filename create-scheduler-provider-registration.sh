#!/bin/bash

FILE="src/reminders/reminders.module.ts"

cp "$FILE" "${FILE}.scheduler.bak"

python3 << 'PY'
from pathlib import Path

file = Path(
    "src/reminders/reminders.module.ts"
)

content = file.read_text()

if "RemindersScheduler" not in content:

    content = content.replace(
"""import {
  RemindersService,
} from './reminders.service.js';""",
"""import {
  RemindersService,
} from './reminders.service.js';

import {
  RemindersScheduler,
} from './reminders.scheduler.js';"""
)

    content = content.replace(
"""providers: [
    RemindersService,
  ],""",
"""providers: [
    RemindersService,
    RemindersScheduler,
  ],"""
)

file.write_text(content)

print(
  "✅ Scheduler provider registered"
)
PY

