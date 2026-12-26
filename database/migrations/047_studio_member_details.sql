-- Migration 047: contact details also for members with a login
-- DEV ONLY. Requires a backup and a dry run before execution.
-- studio_persons held only people without login. From now on an owner can
-- record the details of every plain member, separately in each studio. Name
-- and email of an account stay in users, so email is empty for them here.
-- Changes no rows.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.studio_persons'::regclass
      AND conname = 'fk_studio_persons_managed_user'
  ) THEN
    RAISE EXCEPTION 'fk_studio_persons_managed_user is missing';
  END IF;
END
$guard$;

ALTER TABLE public.studio_persons
  DROP CONSTRAINT fk_studio_persons_managed_user,
  DROP CONSTRAINT studio_persons_pkey,
  ADD CONSTRAINT studio_persons_pkey PRIMARY KEY (tenant_id, user_id),
  ALTER COLUMN email DROP NOT NULL;

COMMIT;
