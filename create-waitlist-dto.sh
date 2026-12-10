#!/bin/bash

mkdir -p src/waitlists/dto

cat > src/waitlists/dto/create-waitlist.dto.ts <<'TS'
export class CreateWaitlistDto {
  sessionId!: string;
  userId!: string;
}
TS

echo "✅ CreateWaitlistDto created"
