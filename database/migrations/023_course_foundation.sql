-- SHANTIMAN F5-B: schema only. Apply separately to DEV after review.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
 IF current_database() <> 'shantiman_dev' THEN RAISE EXCEPTION 'Wrong database'; END IF;
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='courses' AND column_name IN ('course_contents','participant_focus','course_type','is_published')) THEN
   RAISE EXCEPTION 'Course foundation columns already exist';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.courses WHERE id='95ee3aed-e8b0-4b39-98a2-fb7c1fcd6d09' AND tenant_id='e2e401d0-5eb9-4c4e-90d6-01702e935fdc') THEN
   RAISE EXCEPTION 'Expected Pilates Flow baseline missing';
 END IF;
END $$;
ALTER TABLE public.courses
 ADD COLUMN course_contents text[] NOT NULL DEFAULT ARRAY[]::text[],
 ADD COLUMN participant_focus text[] NOT NULL DEFAULT ARRAY[]::text[],
 ADD COLUMN course_type varchar(32) NOT NULL DEFAULT 'UNLIMITED',
 ADD COLUMN is_published boolean NOT NULL DEFAULT false;
COMMIT;
