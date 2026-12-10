BEGIN;

CREATE TABLE membership_products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    name VARCHAR(255) NOT NULL,

    type VARCHAR(50) NOT NULL,

    credits INTEGER,

    usage_limit INTEGER,

    usage_period VARCHAR(20),

    validity_days INTEGER,

    price NUMERIC(10,2) NOT NULL DEFAULT 0,

    currency VARCHAR(10) NOT NULL DEFAULT 'CHF',

    description TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_membership_products_tenant
ON membership_products(tenant_id);

COMMIT;
