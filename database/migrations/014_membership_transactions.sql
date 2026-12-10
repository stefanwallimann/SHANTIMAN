BEGIN;

CREATE TABLE membership_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    membership_id UUID NOT NULL
        REFERENCES memberships(id)
        ON DELETE CASCADE,

    attendance_id UUID,

    credits_change INTEGER NOT NULL,

    description TEXT,

    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_membership_tx_membership
ON membership_transactions(membership_id);

COMMIT;
