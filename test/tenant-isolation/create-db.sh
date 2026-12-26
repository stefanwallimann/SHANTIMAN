#!/usr/bin/env bash
# Creates an empty database for tenant-isolation.pg.spec.ts: the schema of
# shantiman_dev with its system roles and permissions, but no user data.
# shantiman_dev is only read. Run on the host.
set -euo pipefail

target="shantiman_isolation_it_$(date +%Y%m%d_%H%M%S)"

docker exec -i -e TARGET="$target" shantiman-postgres bash -s <<'SQL'
set -euo pipefail
export PGUSER="$POSTGRES_USER"
into() { psql -q -v ON_ERROR_STOP=1 -d "$TARGET" "$@"; }
copy() { psql -q -d shantiman_dev -c "COPY ($2) TO STDOUT" | into -c "COPY $1 FROM STDIN"; }

createdb "$TARGET"
pg_dump -s shantiman_dev | into >/dev/null
copy 'roles (id, name, description, is_system_role)' \
  'SELECT id, name, description, is_system_role FROM roles WHERE is_system_role'
copy 'permissions (id, name, description, is_studio_delegable)' \
  'SELECT id, name, description, is_studio_delegable FROM permissions'
copy 'role_permissions (role_id, permission_id)' \
  'SELECT rp.role_id, rp.permission_id FROM role_permissions rp
   INNER JOIN roles r ON r.id = rp.role_id WHERE r.is_system_role'
SQL

echo "Created $target. Run the test with:"
echo "docker exec -e SHANTIMAN_ISOLATION_DB=$target shantiman-backend npx vitest run test/tenant-isolation"
