BEGIN;

CREATE TABLE memberships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    membership_product_id UUID NOT NULL
        REFERENCES membership_products(id)
        ON DELETE RESTRICT,

    status VARCHAR(50) NOT NULL,

    starts_at TIMESTAMP NOT NULL,

    expires_at TIMESTAMP,

    remaining_credits INTEGER,

    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_memberships_tenant
ON memberships(tenant_id);

CREATE INDEX idx_memberships_user
ON memberships(user_id);

COMMIT;
