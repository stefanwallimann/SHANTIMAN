BEGIN;

CREATE TABLE IF NOT EXISTS tenant_staff (
    id UUID PRIMARY KEY
        DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL,

    user_id UUID NOT NULL,

    display_name VARCHAR(255)
        NOT NULL,

    title VARCHAR(255),

    bio TEXT,

    profile_image_url TEXT,

    email VARCHAR(255),

    phone VARCHAR(50),

    is_active BOOLEAN
        NOT NULL
        DEFAULT TRUE,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    updated_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    CONSTRAINT fk_tenant_staff_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_tenant_staff_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tenant_staff_tenant
ON tenant_staff(tenant_id);

CREATE INDEX IF NOT EXISTS idx_tenant_staff_user
ON tenant_staff(user_id);

CREATE INDEX IF NOT EXISTS idx_tenant_staff_active
ON tenant_staff(is_active);

COMMIT;
