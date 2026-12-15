#!/bin/bash
set -e

mkdir -p src/tenants/dto

cat > src/tenants/dto/create-tenant.dto.ts <<'EOF'
export class CreateTenantDto {
  name!: string;

  slug!: string;

  email?: string;
}
EOF

echo "CreateTenantDto created"
