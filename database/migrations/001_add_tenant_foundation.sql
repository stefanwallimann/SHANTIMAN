BEGIN;

-- ======================================================
-- TENANTS
-- ======================================================

CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    slug VARCHAR(100)
        NOT NULL
        UNIQUE,

    name VARCHAR(255)
        NOT NULL,

    timezone VARCHAR(100)
        NOT NULL
        DEFAULT 'Europe/Zurich',

    is_active BOOLEAN
        NOT NULL
        DEFAULT TRUE,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    updated_at TIMESTAMP
        NOT NULL
        DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenants_slug
ON tenants(slug);

-- ======================================================
-- TENANT USERS
-- ======================================================

CREATE TABLE IF NOT EXISTS tenant_users (
    tenant_id UUID NOT NULL,

    user_id UUID NOT NULL,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    PRIMARY KEY (
        tenant_id,
        user_id
    ),

    CONSTRAINT fk_tenant_users_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_tenant_users_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

-- ======================================================
-- TENANT USER ROLES
-- ======================================================

CREATE TABLE IF NOT EXISTS tenant_user_roles (
    tenant_id UUID NOT NULL,

    user_id UUID NOT NULL,

    role_id UUID NOT NULL,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    PRIMARY KEY (
        tenant_id,
        user_id,
        role_id
    ),

    CONSTRAINT fk_tenant_user_roles_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_tenant_user_roles_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_tenant_user_roles_role
        FOREIGN KEY (role_id)
        REFERENCES roles(id)
        ON DELETE CASCADE
);

COMMIT;
