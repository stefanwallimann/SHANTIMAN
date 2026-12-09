BEGIN;

CREATE TABLE IF NOT EXISTS tenant_locations (
    id UUID PRIMARY KEY
        DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL,

    name VARCHAR(255)
        NOT NULL,

    description TEXT,

    street VARCHAR(255),

    zip_code VARCHAR(20),

    city VARCHAR(100),

    country VARCHAR(100),

    is_online BOOLEAN
        NOT NULL
        DEFAULT FALSE,

    is_active BOOLEAN
        NOT NULL
        DEFAULT TRUE,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    updated_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    CONSTRAINT fk_tenant_locations_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tenant_locations_tenant
ON tenant_locations(tenant_id);

CREATE INDEX IF NOT EXISTS idx_tenant_locations_active
ON tenant_locations(is_active);

COMMIT;
