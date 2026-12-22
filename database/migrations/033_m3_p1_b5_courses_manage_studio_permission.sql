-- SHANTIMAN M3-P1-B2-A3-C2-B5-B3-A6-C
-- Migration 033: courses.manage_studio
-- DEV ONLY. No system role assignments.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.permissions
    WHERE name = 'courses.manage_studio'
  ) THEN
    RAISE EXCEPTION 'Permission already exists';
  END IF;
END
$guard$;

INSERT INTO public.permissions (
  id,
  name,
  description,
  is_studio_delegable
)
VALUES (
  uuid_generate_v4(),
  'courses.manage_studio',
  'Manage studio courses without deletion or ownership transfer',
  true
);

DO $verify$
DECLARE
  permission_count integer;
  delegable boolean;
BEGIN
  SELECT COUNT(*), BOOL_AND(is_studio_delegable)
  INTO permission_count, delegable
  FROM public.permissions
  WHERE name = 'courses.manage_studio';

  IF permission_count <> 1 OR delegable IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Permission verification failed';
  END IF;
END
$verify$;

COMMIT;
