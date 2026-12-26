-- Migration 046: settings of the platform itself
-- DEV ONLY. Requires a backup and a dry run before execution.
-- Exactly one row. Studios cannot register themselves until a SUPER_ADMIN
-- turns it on.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF to_regclass('public.platform_settings') IS NOT NULL THEN
    RAISE EXCEPTION 'platform_settings already exists';
  END IF;
END
$guard$;

CREATE TABLE public.platform_settings (
  id boolean PRIMARY KEY DEFAULT true,
  studio_registration_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_platform_settings_single_row CHECK (id)
);

INSERT INTO public.platform_settings DEFAULT VALUES;

COMMIT;
