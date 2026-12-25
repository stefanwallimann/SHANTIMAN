-- Migration 041: trainers who actually attended a lesson (F2.7, spec 2.5)
-- DEV ONLY. Requires a backup and a dry run before execution.
-- One row means "was present". Independent of the planning in lesson_trainers
-- and of course_trainers, so it outlives the trainer leaving the studio.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF to_regclass('public.lesson_trainer_attendances') IS NOT NULL THEN
    RAISE EXCEPTION 'lesson_trainer_attendances already exists';
  END IF;
END
$guard$;

CREATE TABLE public.lesson_trainer_attendances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  user_id uuid,
  recorded_by_user_id uuid,
  recorded_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_lesson_trainer_attendances_user
    UNIQUE (tenant_id, lesson_id, user_id),

  CONSTRAINT fk_lesson_trainer_attendances_lesson
    FOREIGN KEY (tenant_id, lesson_id)
    REFERENCES public.lessons(tenant_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_lesson_trainer_attendances_user
    FOREIGN KEY (user_id)
    REFERENCES public.users(id)
    ON DELETE SET NULL,

  CONSTRAINT fk_lesson_trainer_attendances_recorded_by
    FOREIGN KEY (recorded_by_user_id)
    REFERENCES public.users(id)
    ON DELETE SET NULL
);

CREATE INDEX idx_lesson_trainer_attendances_user
  ON public.lesson_trainer_attendances (user_id);

COMMIT;
