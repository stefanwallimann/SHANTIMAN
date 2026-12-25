-- Migration 040: keep trainer assignments of held lessons after a trainer leaves
-- DEV ONLY. Requires a backup and a dry run before execution.
-- lesson_trainers no longer depends on course_trainers. The services ensure
-- that only course trainers are assigned; rights never come from lesson_trainers.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_lesson_trainers_course_trainer'
      AND conrelid = 'public.lesson_trainers'::regclass
  ) THEN
    RAISE EXCEPTION 'fk_lesson_trainers_course_trainer not found';
  END IF;
END
$guard$;

ALTER TABLE public.lesson_trainers
  DROP CONSTRAINT fk_lesson_trainers_course_trainer,
  ADD CONSTRAINT fk_lesson_trainers_user
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;

COMMIT;
