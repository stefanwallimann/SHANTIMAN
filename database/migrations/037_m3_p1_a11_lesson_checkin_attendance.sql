-- SHANTIMAN A11-P4-G
-- Migration 037: LessonCheckin / LessonAttendance
-- Preparation only. Execution requires explicit approval.

BEGIN;

CREATE TABLE lesson_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  user_id uuid,

  status varchar(20) NOT NULL DEFAULT 'CHECKED_IN',
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT fk_lesson_checkins_lesson
    FOREIGN KEY (tenant_id, course_id, lesson_id)
    REFERENCES lessons(tenant_id, course_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_lesson_checkins_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT chk_lesson_checkins_status
    CHECK (status IN ('CHECKED_IN','WITHDRAWN'))
);

CREATE UNIQUE INDEX uq_lesson_checkins_user
  ON lesson_checkins (tenant_id, lesson_id, user_id);

CREATE INDEX idx_lesson_checkins_lesson
  ON lesson_checkins (tenant_id, lesson_id, status);

CREATE TABLE lesson_attendances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  user_id uuid,

  status varchar(20) NOT NULL,
  recorded_by_user_id uuid,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  corrected_by_user_id uuid,
  corrected_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT fk_lesson_attendances_lesson
    FOREIGN KEY (tenant_id, course_id, lesson_id)
    REFERENCES lessons(tenant_id, course_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_lesson_attendances_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT fk_lesson_attendances_recorded_by
    FOREIGN KEY (recorded_by_user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT fk_lesson_attendances_corrected_by
    FOREIGN KEY (corrected_by_user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT chk_lesson_attendances_status
    CHECK (status IN ('PRESENT','ABSENT'))
);

CREATE UNIQUE INDEX uq_lesson_attendances_user
  ON lesson_attendances (tenant_id, lesson_id, user_id);

CREATE INDEX idx_lesson_attendances_lesson
  ON lesson_attendances (tenant_id, lesson_id, status);

COMMIT;
