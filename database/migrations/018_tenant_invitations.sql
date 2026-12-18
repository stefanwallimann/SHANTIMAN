BEGIN;

CREATE TABLE tenant_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  tenant_id UUID NOT NULL
    REFERENCES tenants(id) ON DELETE CASCADE,

  email VARCHAR(255) NOT NULL,

  role_id UUID NOT NULL
    REFERENCES roles(id),

  token_hash VARCHAR(64) NOT NULL UNIQUE,

  expires_at TIMESTAMPTZ NOT NULL,

  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,

  created_by UUID NOT NULL
    REFERENCES users(id),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_invitation_email
    CHECK (length(trim(email)) > 0),

  CONSTRAINT chk_invitation_usage
    CHECK (used_at IS NULL OR revoked_at IS NULL),

  CONSTRAINT chk_invitation_expiry
    CHECK (expires_at > created_at)
);

CREATE UNIQUE INDEX uq_tenant_open_invitation
ON tenant_invitations (tenant_id)
WHERE used_at IS NULL
  AND revoked_at IS NULL;

CREATE INDEX idx_tenant_invitations_email
ON tenant_invitations (email);

COMMIT;
