-- SHANTIMAN M3-P1-B2-A3-B2
-- Migration 030: Tenant-scoped custom studio roles
-- DEV ONLY
-- Historical migrations remain unchanged.

BEGIN;

DO $migration$
DECLARE
  v_role_count integer;
  v_invalid_roles integer;
BEGIN

  -- Database identity.

  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION
      'Unexpected database: %',
      current_database();
  END IF;

  -- Verify existing system role count.

  SELECT COUNT(*)
  INTO v_role_count
  FROM roles;

  IF v_role_count <> 6 THEN
    RAISE EXCEPTION
      'Unexpected role count: %',
      v_role_count;
  END IF;

  -- Verify exact expected system role names.

  SELECT COUNT(*)
  INTO v_invalid_roles
  FROM roles
  WHERE name NOT IN (
    'SUPER_ADMIN',
    'BUSINESS_OWNER',
    'STAFF_MEMBER',
    'TRAINER',
    'MEMBER',
    'GUEST_MEMBER'
  );

  IF v_invalid_roles <> 0 THEN
    RAISE EXCEPTION
      'Unexpected existing role names';
  END IF;

  -- Prevent duplicate schema application.

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'roles'
      AND column_name IN (
        'tenant_id',
        'is_system_role'
      )
  ) THEN
    RAISE EXCEPTION
      'Custom role schema already present';
  END IF;

END
$migration$;

-- Add tenant ownership.

ALTER TABLE roles
ADD COLUMN tenant_id uuid NULL;

-- Identify immutable system roles.

ALTER TABLE roles
ADD COLUMN is_system_role boolean
NOT NULL DEFAULT true;

-- Tenant ownership FK.

ALTER TABLE roles
ADD CONSTRAINT fk_roles_tenant
FOREIGN KEY (tenant_id)
REFERENCES tenants(id)
ON DELETE RESTRICT;

-- Role classification invariant.

ALTER TABLE roles
ADD CONSTRAINT chk_roles_scope
CHECK (
  (
    is_system_role = true
    AND tenant_id IS NULL
  )
  OR
  (
    is_system_role = false
    AND tenant_id IS NOT NULL
  )
);

-- Remove old global name uniqueness.

ALTER TABLE roles
DROP CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7";

-- Global system role uniqueness.

CREATE UNIQUE INDEX uq_roles_system_name
ON roles(name)
WHERE is_system_role = true;

-- Tenant-local custom role uniqueness.

CREATE UNIQUE INDEX uq_roles_tenant_name
ON roles(tenant_id, name)
WHERE is_system_role = false;

COMMIT;
