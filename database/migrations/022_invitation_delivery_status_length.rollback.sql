-- SHANTIMAN M2.1-B4-C.2: guarded rollback of status length only.
-- Never execute while application code can write DELIVERY_AUTHORIZED.
-- This does NOT reverse migration 021 or authorization metadata.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
-- Serialize against concurrent writes before checking values.
LOCK TABLE public.invitation_delivery_outbox IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF current_database() <> 'shantiman_onboarding_it_20261218_185918' THEN
    RAISE EXCEPTION 'STOP: unexpected database';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='invitation_delivery_outbox'
      AND column_name='status' AND data_type='character varying'
      AND character_maximum_length=32
  ) THEN
    RAISE EXCEPTION 'STOP: expected status VARCHAR(32)';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.invitation_delivery_outbox
    WHERE length(status) > 16 OR status = 'DELIVERY_AUTHORIZED'
       OR authorized_at IS NOT NULL OR authorization_attempt IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'STOP: authorized or oversized rows prevent safe rollback';
  END IF;
END $$;
ALTER TABLE public.invitation_delivery_outbox
  ALTER COLUMN status TYPE VARCHAR(16);
COMMIT;
