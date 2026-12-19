-- SHANTIMAN M2.1-B4-C.2: status length correction.
-- Apply only after explicit database identity and migration-state checks.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
  IF current_database() <> 'shantiman_onboarding_it_20261218_185918' THEN
    RAISE EXCEPTION 'STOP: unexpected database';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='invitation_delivery_outbox'
      AND column_name='status' AND data_type='character varying'
      AND character_maximum_length=16
  ) THEN
    RAISE EXCEPTION 'STOP: expected status VARCHAR(16)';
  END IF;
END $$;
ALTER TABLE public.invitation_delivery_outbox
  ALTER COLUMN status TYPE VARCHAR(32);
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='invitation_delivery_outbox'
      AND column_name='status' AND character_maximum_length=32
  ) THEN
    RAISE EXCEPTION 'STOP: status length verification failed';
  END IF;
END $$;
COMMIT;
