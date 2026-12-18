BEGIN;
CREATE TABLE invitation_delivery_outbox (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 invitation_id uuid REFERENCES tenant_invitations(id) ON DELETE CASCADE,
 delivery_type varchar(32) NOT NULL CHECK (delivery_type IN ('TENANT_INVITATION','MEMBER_INVITATION')),
 recipient_email varchar(255) NOT NULL CHECK (length(trim(recipient_email))>0),
 ciphertext text NOT NULL,
 iv varchar(24) NOT NULL,
 auth_tag varchar(32) NOT NULL,
 key_version varchar(32) NOT NULL,
 status varchar(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','SENT','FAILED','CANCELLED')),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
 next_attempt_at timestamptz NOT NULL DEFAULT now(),
 sent_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT chk_tenant_invitation_link CHECK (delivery_type <> 'TENANT_INVITATION' OR invitation_id IS NOT NULL)
);
CREATE UNIQUE INDEX uq_delivery_tenant_invitation ON invitation_delivery_outbox(invitation_id)
 WHERE delivery_type='TENANT_INVITATION';
CREATE INDEX idx_delivery_pending ON invitation_delivery_outbox(next_attempt_at)
 WHERE status IN ('PENDING','FAILED');
COMMIT;
