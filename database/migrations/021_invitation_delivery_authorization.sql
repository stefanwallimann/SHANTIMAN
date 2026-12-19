BEGIN;

-- SHANTIMAN M2.1-B.2.2-B1
-- Atomic invitation delivery authorization.
--
-- Existing rows remain unchanged.
-- No automatic delivery or retry is enabled.

ALTER TABLE invitation_delivery_outbox
  ADD COLUMN authorized_at TIMESTAMPTZ,
  ADD COLUMN authorization_attempt INTEGER;

-- Extend the existing status constraint.
ALTER TABLE invitation_delivery_outbox
  DROP CONSTRAINT invitation_delivery_outbox_status_check;

ALTER TABLE invitation_delivery_outbox
  ADD CONSTRAINT invitation_delivery_outbox_status_check
  CHECK (
    status IN (
      'PENDING',
      'PROCESSING',
      'DELIVERY_AUTHORIZED',
      'SENT',
      'FAILED',
      'CANCELLED'
    )
  );

-- Authorization must reference a positive claim attempt.
ALTER TABLE invitation_delivery_outbox
  ADD CONSTRAINT chk_delivery_authorization_attempt
  CHECK (
    authorization_attempt IS NULL
    OR authorization_attempt > 0
  );

-- Authorization metadata must be complete.
ALTER TABLE invitation_delivery_outbox
  ADD CONSTRAINT chk_delivery_authorization_pair
  CHECK (
    (
      authorized_at IS NULL
      AND authorization_attempt IS NULL
    )
    OR
    (
      authorized_at IS NOT NULL
      AND authorization_attempt IS NOT NULL
    )
  );

-- An authorized delivery requires matching claim metadata.
ALTER TABLE invitation_delivery_outbox
  ADD CONSTRAINT chk_delivery_authorized_state
  CHECK (
    status <> 'DELIVERY_AUTHORIZED'
    OR (
      authorized_at IS NOT NULL
      AND authorization_attempt = attempts
    )
  );

-- A pending or cancelled delivery cannot retain authorization.
ALTER TABLE invitation_delivery_outbox
  ADD CONSTRAINT chk_delivery_inactive_authorization
  CHECK (
    status NOT IN ('PENDING', 'CANCELLED')
    OR authorized_at IS NULL
  );

COMMIT;
