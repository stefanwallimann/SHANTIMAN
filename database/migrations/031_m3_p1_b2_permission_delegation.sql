-- SHANTIMAN M3-P1-B2-A3-C1-D3
-- Migration 031: Studio permission delegation
-- DEV ONLY
-- Historical migrations remain unchanged.

BEGIN;

DO $migration$
DECLARE
  v_permission_count integer;
  v_custom_roles integer;
BEGIN

  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION
      'Unexpected database: %',
      current_database();
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'permissions'
      AND column_name = 'is_studio_delegable'
  ) THEN
    RAISE EXCEPTION
      'Permission delegation schema already exists';
  END IF;

  SELECT COUNT(*)
  INTO v_permission_count
  FROM permissions;

  IF v_permission_count <> 19 THEN
    RAISE EXCEPTION
      'Unexpected permission count: %',
      v_permission_count;
  END IF;

  SELECT COUNT(*)
  INTO v_custom_roles
  FROM roles
  WHERE is_system_role = false;

  IF v_custom_roles <> 0 THEN
    RAISE EXCEPTION
      'Custom roles already exist: %',
      v_custom_roles;
  END IF;

END
$migration$;

ALTER TABLE permissions
ADD COLUMN is_studio_delegable boolean
NOT NULL DEFAULT false;

COMMIT;
