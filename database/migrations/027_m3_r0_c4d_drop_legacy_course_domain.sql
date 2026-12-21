-- SHANTIMAN M3-R0-C4-D2
-- DEV ONLY
-- Requires separate execution approval.
-- Backup: shantiman_dev_pre_m3r0c4_20261221_195313.dump
-- Historical migrations remain unchanged.

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION
      'ABORT: Unexpected database %',
      current_database();
  END IF;

  IF (
    SELECT count(*)
    FROM (
      VALUES
        ('attendances'),
        ('waitlists'),
        ('bookings'),
        ('course_sessions'),
        ('course_schedule_entries'),
        ('courses')
    ) AS targets(name)
    WHERE to_regclass(
      format('public.%I', name)
    ) IS NOT NULL
  ) <> 6 THEN
    RAISE EXCEPTION
      'ABORT: Expected six legacy tables';
  END IF;
END
$guard$;

-- Lock all target tables before final dependency check.

LOCK TABLE
  public.attendances,
  public.waitlists,
  public.bookings,
  public.course_sessions,
  public.course_schedule_entries,
  public.courses
IN ACCESS EXCLUSIVE MODE;

DO $guard$
DECLARE
  external_fk_count integer;
BEGIN

  SELECT count(*)
  INTO external_fk_count
  FROM pg_constraint c
  WHERE c.contype = 'f'
    AND c.confrelid IN (
      'public.attendances'::regclass,
      'public.waitlists'::regclass,
      'public.bookings'::regclass,
      'public.course_sessions'::regclass,
      'public.course_schedule_entries'::regclass,
      'public.courses'::regclass
    )
    AND c.conrelid NOT IN (
      'public.attendances'::regclass,
      'public.waitlists'::regclass,
      'public.bookings'::regclass,
      'public.course_sessions'::regclass,
      'public.course_schedule_entries'::regclass,
      'public.courses'::regclass
    );

  IF external_fk_count <> 0 THEN
    RAISE EXCEPTION
      'ABORT: % external foreign keys detected',
      external_fk_count;
  END IF;

END
$guard$;

-- Remove exactly the approved legacy domain tables.
-- No CASCADE.

DROP TABLE
  public.attendances,
  public.waitlists,
  public.bookings,
  public.course_sessions,
  public.course_schedule_entries,
  public.courses
RESTRICT;

COMMIT;
