-- SHANTIMAN F7-B3-B2-A3
-- Course and session creator ownership
-- Historical records remain nullable.
-- No automatic backfill.

BEGIN;

ALTER TABLE public.courses
  ADD COLUMN created_by_user_id uuid NULL;

ALTER TABLE public.course_sessions
  ADD COLUMN created_by_user_id uuid NULL;

ALTER TABLE public.courses
  ADD CONSTRAINT fk_f7_course_creator
  FOREIGN KEY (created_by_user_id)
  REFERENCES public.users(id)
  ON UPDATE RESTRICT
  ON DELETE RESTRICT;

ALTER TABLE public.course_sessions
  ADD CONSTRAINT fk_f7_session_creator
  FOREIGN KEY (created_by_user_id)
  REFERENCES public.users(id)
  ON UPDATE RESTRICT
  ON DELETE RESTRICT;

COMMIT;
