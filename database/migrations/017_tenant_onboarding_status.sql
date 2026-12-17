BEGIN;

-- Add onboarding state without changing existing activation.

ALTER TABLE tenants
ADD COLUMN onboarding_status VARCHAR(32);

-- Existing studios are already approved.

UPDATE tenants
SET onboarding_status = 'APPROVED';

-- New studios begin in INVITED state.

ALTER TABLE tenants
ALTER COLUMN onboarding_status
SET DEFAULT 'INVITED';

ALTER TABLE tenants
ALTER COLUMN onboarding_status
SET NOT NULL;

-- Restrict allowed onboarding states.

ALTER TABLE tenants
ADD CONSTRAINT chk_tenant_onboarding_status
CHECK (
  onboarding_status IN (
    'INVITED',
    'REGISTRATION_IN_PROGRESS',
    'WAITING_FOR_APPROVAL',
    'APPROVED',
    'REJECTED'
  )
);

-- An unapproved studio can never be active.
-- Approved studios may subsequently be deactivated.

ALTER TABLE tenants
ADD CONSTRAINT chk_tenant_activation_approval
CHECK (
  onboarding_status = 'APPROVED'
  OR is_active = false
);

-- New studios must start inactive.

ALTER TABLE tenants
ALTER COLUMN is_active
SET DEFAULT false;

COMMIT;
