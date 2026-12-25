-- Migration 042: link notifications to their course
-- DEV ONLY. Requires a backup and a dry run before execution.
-- Existing notifications keep NULL and stay readable without a link.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notifications'
      AND column_name = 'course_id'
  ) THEN
    RAISE EXCEPTION 'notifications.course_id already exists';
  END IF;
END
$guard$;

ALTER TABLE public.notifications
  ADD COLUMN course_id uuid,
  ADD CONSTRAINT fk_notifications_course
    FOREIGN KEY (tenant_id, course_id)
    REFERENCES public.courses(tenant_id, id)
    ON DELETE SET NULL (course_id);

COMMIT;
