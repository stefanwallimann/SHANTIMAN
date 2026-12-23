-- SHANTIMAN A11-P4-A
-- Migration 034: Course / Lesson Foundation
-- Preparation only. Execution requires approval.

BEGIN;

CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  original_creator_id uuid NOT NULL,
  responsible_trainer_id uuid NOT NULL,

  title varchar(150) NOT NULL,
  description text,
  remarks varchar(2000),
  status varchar(20) NOT NULL DEFAULT 'DRAFT',

  default_location varchar(255),
  default_duration_minutes integer NOT NULL,
  default_capacity integer NOT NULL,
  minimum_participants integer,
  registration_deadline_minutes integer,
  cancellation_deadline_minutes integer,

  lesson_checkin_enabled boolean NOT NULL DEFAULT false,
  price integer NOT NULL DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_courses_tenant_id UNIQUE (tenant_id, id),

  CONSTRAINT fk_courses_tenant
    FOREIGN KEY (tenant_id)
    REFERENCES tenants(id) ON DELETE RESTRICT,

  CONSTRAINT fk_courses_original_creator
    FOREIGN KEY (original_creator_id)
    REFERENCES users(id) ON DELETE RESTRICT,

  CONSTRAINT fk_courses_responsible_trainer
    FOREIGN KEY (responsible_trainer_id)
    REFERENCES users(id) ON DELETE RESTRICT,

  CONSTRAINT chk_courses_status
    CHECK (status IN ('DRAFT','PUBLISHED','ARCHIVED','CANCELLED')),

  CONSTRAINT chk_courses_duration
    CHECK (default_duration_minutes > 0),

  CONSTRAINT chk_courses_capacity
    CHECK (default_capacity > 0),

  CONSTRAINT chk_courses_minimum
    CHECK (minimum_participants IS NULL OR minimum_participants >= 0),

  CONSTRAINT chk_courses_registration_deadline
    CHECK (registration_deadline_minutes IS NULL OR registration_deadline_minutes >= 0),

  CONSTRAINT chk_courses_cancellation_deadline
    CHECK (cancellation_deadline_minutes IS NULL OR cancellation_deadline_minutes >= 0),

  CONSTRAINT chk_courses_price
    CHECK (price >= 0)
);

CREATE TABLE lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,

  status varchar(20) NOT NULL DEFAULT 'DRAFT',
  starts_at timestamptz NOT NULL,

  location_override varchar(255),
  duration_override_minutes integer,
  capacity_override integer,
  minimum_participants_override integer,
  registration_deadline_override_minutes integer,
  cancellation_deadline_override_minutes integer,

  recurrence_group_id uuid,
  is_recurrence_exception boolean NOT NULL DEFAULT false,
  replacement_for_lesson_id uuid,

  completed_at timestamptz,
  completed_by_user_id uuid,
  completed_location varchar(255),
  completed_duration_minutes integer,
  completed_capacity integer,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_lessons_tenant_id
    UNIQUE (tenant_id, id),

  CONSTRAINT uq_lessons_tenant_course_id
    UNIQUE (tenant_id, course_id, id),

  CONSTRAINT fk_lessons_course
    FOREIGN KEY (tenant_id, course_id)
    REFERENCES courses(tenant_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_lessons_replacement
    FOREIGN KEY (tenant_id, replacement_for_lesson_id)
    REFERENCES lessons(tenant_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_lessons_completed_by
    FOREIGN KEY (completed_by_user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT chk_lessons_status
    CHECK (status IN ('DRAFT','SCHEDULED','COMPLETED','CANCELLED')),

  CONSTRAINT chk_lessons_duration
    CHECK (duration_override_minutes IS NULL OR duration_override_minutes > 0),

  CONSTRAINT chk_lessons_capacity
    CHECK (capacity_override IS NULL OR capacity_override > 0),

  CONSTRAINT chk_lessons_minimum
    CHECK (minimum_participants_override IS NULL OR minimum_participants_override >= 0),

  CONSTRAINT chk_lessons_registration_deadline
    CHECK (registration_deadline_override_minutes IS NULL OR registration_deadline_override_minutes >= 0),

  CONSTRAINT chk_lessons_cancellation_deadline
    CHECK (cancellation_deadline_override_minutes IS NULL OR cancellation_deadline_override_minutes >= 0),

  CONSTRAINT chk_lessons_completed_duration
    CHECK (completed_duration_minutes IS NULL OR completed_duration_minutes > 0),

  CONSTRAINT chk_lessons_completed_capacity
    CHECK (completed_capacity IS NULL OR completed_capacity > 0)
);

CREATE INDEX idx_courses_tenant_status
  ON courses (tenant_id, status);

CREATE INDEX idx_lessons_tenant_course
  ON lessons (tenant_id, course_id);

CREATE INDEX idx_lessons_tenant_starts
  ON lessons (tenant_id, starts_at);

COMMIT;
