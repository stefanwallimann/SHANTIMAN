#!/bin/bash

cat > src/memberships/dto/create-membership.dto.ts <<'EOT'
import {
  IsUUID,
  IsOptional,
  IsDateString,
} from 'class-validator';

export class CreateMembershipDto {
  @IsUUID()
  userId!: string;

  @IsUUID()
  membershipProductId!: string;

  @IsDateString()
  startsAt!: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
EOT

echo ""
echo "✅ create-membership.dto.ts fixed"
echo ""
