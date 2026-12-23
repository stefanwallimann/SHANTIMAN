-- SHANTIMAN A11-P4-F
-- Migration 036: CourseEnrollment
-- Preparation only. Execution requires approval.

BEGIN;

CREATE TABLE course_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,
  user_id uuid,

  status varchar(20) NOT NULL DEFAULT 'PENDING',
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by_user_id uuid,
  decision_reason varchar(500),
  ended_at timestamptz,
  ended_by_user_id uuid,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_course_enrollments_tenant_course_id
    UNIQUE (tenant_id, course_id, id),

  CONSTRAINT fk_course_enrollments_course
    FOREIGN KEY (tenant_id, course_id)
    REFERENCES courses(tenant_id, id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_course_enrollments_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT fk_course_enrollments_decided_by
    FOREIGN KEY (decided_by_user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT fk_course_enrollments_ended_by
    FOREIGN KEY (ended_by_user_id)
    REFERENCES users(id)
    ON DELETE SET NULL,

  CONSTRAINT chk_course_enrollments_status
    CHECK (status IN (
      'PENDING','APPROVED','REJECTED','WITHDRAWN','ENDED'
    )),

  CONSTRAINT chk_course_enrollments_active_user
    CHECK (
      status NOT IN ('PENDING','APPROVED')
      OR user_id IS NOT NULL
    )
);

CREATE UNIQUE INDEX uq_course_enrollments_active
  ON course_enrollments (tenant_id, course_id, user_id)
  WHERE status IN ('PENDING','APPROVED');

CREATE INDEX idx_course_enrollments_tenant_course_status
  ON course_enrollments (tenant_id, course_id, status);

CREATE INDEX idx_course_enrollments_user
  ON course_enrollments (user_id);

COMMIT;
