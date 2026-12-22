-- SHANTIMAN M3-P1-B2-A2-04
-- ADMIN -> STAFF_MEMBER
-- Hardened DEV migration
-- Historical migrations remain unchanged.

BEGIN;

DO $migration$
DECLARE
  v_role_id uuid;
  v_permission_count integer;
  v_tenant_assignments integer;
  v_global_assignments integer;
BEGIN

  -- Database safety.

  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION
      'Unexpected database: %',
      current_database();
  END IF;

  -- Verify exact ADMIN identity.

  SELECT id
  INTO v_role_id
  FROM roles
  WHERE name = 'ADMIN';

  IF v_role_id IS DISTINCT FROM
    '81811463-19a9-43df-9141-ca0931cd7308'::uuid
  THEN
    RAISE EXCEPTION
      'ADMIN role identity mismatch';
  END IF;

  -- Prevent conflicting target role.

  IF EXISTS (
    SELECT 1
    FROM roles
    WHERE name = 'STAFF_MEMBER'
  ) THEN
    RAISE EXCEPTION
      'STAFF_MEMBER already exists';
  END IF;

  -- Verify no tenant assignments.

  SELECT COUNT(*)
  INTO v_tenant_assignments
  FROM tenant_user_roles
  WHERE role_id = v_role_id;

  IF v_tenant_assignments <> 0 THEN
    RAISE EXCEPTION
      'ADMIN has tenant assignments: %',
      v_tenant_assignments;
  END IF;

  -- Verify no global assignments.

  SELECT COUNT(*)
  INTO v_global_assignments
  FROM user_roles
  WHERE "rolesId" = v_role_id;

  IF v_global_assignments <> 0 THEN
    RAISE EXCEPTION
      'ADMIN has global assignments: %',
      v_global_assignments;
  END IF;

  -- Verify exact ADMIN permission whitelist.

  IF EXISTS (
    SELECT p.name
    FROM role_permissions rp
    JOIN permissions p
      ON p.id = rp.permission_id
    WHERE rp.role_id = v_role_id

    EXCEPT

    SELECT unnest(ARRAY[
      'bookings.cancel',
      'bookings.create',
      'bookings.read',
      'content.publish',
      'content.unpublish',
      'courses.create',
      'courses.delete',
      'courses.read',
      'courses.update',
      'roles.manage',
      'settings.manage',
      'users.create',
      'users.delete',
      'users.read',
      'users.update'
    ])
  )
  OR EXISTS (
    SELECT unnest(ARRAY[
      'bookings.cancel',
      'bookings.create',
      'bookings.read',
      'content.publish',
      'content.unpublish',
      'courses.create',
      'courses.delete',
      'courses.read',
      'courses.update',
      'roles.manage',
      'settings.manage',
      'users.create',
      'users.delete',
      'users.read',
      'users.update'
    ])

    EXCEPT

    SELECT p.name
    FROM role_permissions rp
    JOIN permissions p
      ON p.id = rp.permission_id
    WHERE rp.role_id = v_role_id
  )
  THEN
    RAISE EXCEPTION
      'ADMIN permission whitelist mismatch';
  END IF;

  -- Remove ADMIN permission assignments.

  DELETE FROM role_permissions
  WHERE role_id = v_role_id;

  -- Rename role while preserving UUID.

  UPDATE roles
  SET
    name = 'STAFF_MEMBER',
    description =
      'Studio staff membership; permissions delegated separately'
  WHERE id = v_role_id
    AND name = 'ADMIN';

  IF NOT FOUND THEN
    RAISE EXCEPTION
      'ADMIN rename failed';
  END IF;

  RAISE NOTICE
    'ADMIN successfully migrated to STAFF_MEMBER';

END
$migration$;

COMMIT;
