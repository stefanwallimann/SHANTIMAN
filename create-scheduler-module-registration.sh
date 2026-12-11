#!/bin/bash

FILE="src/app.module.ts"

cp "$FILE" "${FILE}.scheduler.bak"

python3 << 'PY'
from pathlib import Path

file = Path("src/app.module.ts")

content = file.read_text()

if "ScheduleModule" not in content:

    content = content.replace(
"""import { Module } from '@nestjs/common';""",
"""import { Module } from '@nestjs/common';

import {
  ScheduleModule,
} from '@nestjs/schedule';"""
)

    content = content.replace(
"""imports: [""",
"""imports: [

    ScheduleModule.forRoot(),"""
)

file.write_text(content)

print(
  "✅ ScheduleModule registered"
)
PY

