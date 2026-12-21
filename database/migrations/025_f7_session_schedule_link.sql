-- SHANTIMAN F7-B2 | Migration 025 | DRAFT ONLY - DO NOT EXECUTE YET
-- Based on F7-A7 schema inventory. Review and dry-run in disposable DB first.
-- No location/staff nullability change, no backfill, no session generation.
-- Does not alter existing ON DELETE CASCADE rules elsewhere.

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

-- Prevent silent re-application: fail if column already exists.
ALTER TABLE public.course_sessions
  ADD COLUMN schedule_entry_id uuid NULL;

-- Composite key is needed for a tenant+course-scoped FK, rather than id-only FK.
-- This is a redundant uniqueness guarantee logically (id is already PK),
-- but provides the exact referenced column set for PostgreSQL FK enforcement.
ALTER TABLE public.course_schedule_entries
  ADD CONSTRAINT uq_f7_schedule_tenant_course_id
  UNIQUE (tenant_id, course_id, id);

-- Each planning entry may link to at most one concrete session.
-- NULL is allowed for legacy sessions not yet linked to F6 schedules.
ALTER TABLE public.course_sessions
  ADD CONSTRAINT uq_f7_session_schedule_entry
  UNIQUE (schedule_entry_id);

-- Enforce that linked session, course and schedule entry share the same tenant/course.
-- RESTRICT preserves schedule rows while a linked session exists.
ALTER TABLE public.course_sessions
  ADD CONSTRAINT fk_f7_session_schedule_tenant_course
  FOREIGN KEY (tenant_id, course_id, schedule_entry_id)
  REFERENCES public.course_schedule_entries (tenant_id, course_id, id)
  ON UPDATE RESTRICT
  ON DELETE RESTRICT;

COMMIT;
-- NO BACKFILL: linking existing sessions requires reviewed mapping.
-- FOLLOW-UP: TypeORM entity field, atomic sync, cancellation semantics, tests.
