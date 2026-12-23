-- SHANTIMAN A11-P4-I2-A
-- Migration 038: CourseMessage
-- Preparation only. Execution requires explicit approval.

BEGIN;

CREATE TABLE course_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,
  lesson_id uuid,
  author_user_id uuid NOT NULL,

  subject varchar(150) NOT NULL,
  body varchar(5000) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'DRAFT',
  published_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT fk_course_messages_course
    FOREIGN KEY (tenant_id, course_id)
    REFERENCES courses(tenant_id, id)
    ON DELETE CASCADE,

  CONSTRAINT fk_course_messages_lesson
    FOREIGN KEY (tenant_id, course_id, lesson_id)
    REFERENCES lessons(tenant_id, course_id, id)
    ON DELETE CASCADE,

  CONSTRAINT fk_course_messages_author
    FOREIGN KEY (author_user_id)
    REFERENCES users(id)
    ON DELETE RESTRICT,

  CONSTRAINT chk_course_messages_status
    CHECK (status IN ('DRAFT','PUBLISHED')),

  CONSTRAINT chk_course_messages_published
    CHECK (
      (status = 'DRAFT' AND published_at IS NULL)
      OR
      (status = 'PUBLISHED' AND published_at IS NOT NULL)
    ),

  CONSTRAINT chk_course_messages_subject
    CHECK (length(btrim(subject)) > 0),

  CONSTRAINT chk_course_messages_body
    CHECK (length(btrim(body)) > 0)
);

CREATE INDEX idx_course_messages_course
  ON course_messages (tenant_id, course_id, status);

CREATE INDEX idx_course_messages_lesson
  ON course_messages (tenant_id, course_id, lesson_id, status);

CREATE INDEX idx_course_messages_author
  ON course_messages (author_user_id);

COMMIT;
