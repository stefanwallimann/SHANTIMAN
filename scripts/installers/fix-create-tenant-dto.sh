#!/bin/bash
set -e

cat > src/tenants/dto/create-tenant.dto.ts <<'EOF'
import {
  IsEmail,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateTenantDto {

  @IsString()
  name!: string;

  @IsString()
  slug!: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}
EOF

echo ""
echo "================================="
echo "CREATE TENANT DTO FIXED"
echo "================================="
