-- SHANTIMAN MVP-F6-B2 | Migration 024 | DRAFT - NOT EXECUTED
-- Target: shantiman_dev only. Review and isolated dry-run before applying.
-- Preserves existing courses and course_sessions. No synthetic dates.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Migration 024 refused: expected shantiman_dev, got %', current_database();
  END IF;
  IF to_regclass('public.courses') IS NULL OR to_regclass('public.course_sessions') IS NULL THEN
    RAISE EXCEPTION 'Migration 024 refused: baseline tables missing';
  END IF;
  IF to_regclass('public.course_schedule_entries') IS NOT NULL THEN
    RAISE EXCEPTION 'Migration 024 refused: schedule entries table already exists';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='courses'
      AND column_name='course_type'
  ) THEN
    RAISE EXCEPTION 'Migration 024 refused: course_type missing';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='courses'
      AND column_name IN ('start_date','end_date','execution_date','weekdays','start_time','end_time')
  ) THEN
    RAISE EXCEPTION 'Migration 024 refused: at least one target column already exists';
  END IF;
END
$guard$;

ALTER TABLE public.courses
  ADD COLUMN start_date date NULL,
  ADD COLUMN end_date date NULL,
  ADD COLUMN execution_date date NULL,
  ADD COLUMN weekdays smallint[] NULL,
  ADD COLUMN start_time time without time zone NULL,
  ADD COLUMN end_time time without time zone NULL;

-- Only enforce intrinsic consistency at the database layer.
-- Incomplete drafts remain valid; publication completeness is enforced in NestJS.
ALTER TABLE public.courses
  ADD CONSTRAINT ck_courses_f6_date_order
    CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date),
  ADD CONSTRAINT ck_courses_f6_weekdays
    CHECK (
      weekdays IS NULL OR (
        array_position(weekdays, NULL) IS NULL
        AND cardinality(weekdays) BETWEEN 1 AND 7
        AND weekdays <@ ARRAY[1,2,3,4,5,6,7]::smallint[]
        AND cardinality(array_positions(weekdays, 1)) <= 1
        AND cardinality(array_positions(weekdays, 2)) <= 1
        AND cardinality(array_positions(weekdays, 3)) <= 1
        AND cardinality(array_positions(weekdays, 4)) <= 1
        AND cardinality(array_positions(weekdays, 5)) <= 1
        AND cardinality(array_positions(weekdays, 6)) <= 1
        AND cardinality(array_positions(weekdays, 7)) <= 1
      )
    );

-- A composite key lets child rows reference course AND tenant together.
ALTER TABLE public.courses
  ADD CONSTRAINT uq_courses_f6_tenant_id_id UNIQUE (tenant_id, id);

CREATE TABLE public.course_schedule_entries (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL,
  execution_date date NOT NULL,
  start_time time without time zone NOT NULL,
  duration_minutes integer NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now(),
  CONSTRAINT fk_course_schedule_entries_course_tenant
    FOREIGN KEY (tenant_id, course_id)
    REFERENCES public.courses (tenant_id, id)
    ON DELETE RESTRICT,
  CONSTRAINT ck_course_schedule_entries_positive_duration
    CHECK (duration_minutes > 0),
  CONSTRAINT uq_course_schedule_entries_slot
    UNIQUE (tenant_id, course_id, execution_date, start_time)
);

CREATE INDEX idx_course_schedule_entries_course_date
  ON public.course_schedule_entries (tenant_id, course_id, execution_date, start_time);

-- Out of scope for this schema migration:
-- * course type immutability (enforce in authenticated course update service)
-- * weekday uniqueness and publication validation, including at least one recurring entry
-- * recurring entry dates within course bounds (validate transactionally)
-- * authorization and tenant scoping in service/controller
-- * duration_minutes default 60 in existing courses (do not reinterpret as entered)
-- * timezone and daylight-saving handling for future actual sessions
COMMIT;
