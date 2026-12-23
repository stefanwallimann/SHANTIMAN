-- SHANTIMAN A11-P4-B
-- Migration 035: CourseTrainer / LessonTrainer
-- Preparation only. Execution requires approval.

BEGIN;

CREATE TABLE course_trainers (
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,
  user_id uuid NOT NULL,
  assigned_by_user_id uuid,
  assigned_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_course_trainers
    PRIMARY KEY (tenant_id, course_id, user_id),

  CONSTRAINT fk_course_trainers_course
    FOREIGN KEY (tenant_id, course_id)
    REFERENCES courses(tenant_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_course_trainers_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_course_trainers_assigned_by
    FOREIGN KEY (assigned_by_user_id)
    REFERENCES users(id)
    ON DELETE SET NULL
);

CREATE TABLE lesson_trainers (
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  user_id uuid NOT NULL,
  assigned_by_user_id uuid,
  assigned_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_lesson_trainers
    PRIMARY KEY (tenant_id, lesson_id, user_id),

  CONSTRAINT fk_lesson_trainers_lesson
    FOREIGN KEY (tenant_id, course_id, lesson_id)
    REFERENCES lessons(tenant_id, course_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_lesson_trainers_course_trainer
    FOREIGN KEY (tenant_id, course_id, user_id)
    REFERENCES course_trainers(tenant_id, course_id, user_id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_lesson_trainers_assigned_by
    FOREIGN KEY (assigned_by_user_id)
    REFERENCES users(id)
    ON DELETE SET NULL
);

CREATE INDEX idx_course_trainers_user
  ON course_trainers (user_id);

CREATE INDEX idx_lesson_trainers_user
  ON lesson_trainers (user_id);

COMMIT;
