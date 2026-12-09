BEGIN;

CREATE TABLE IF NOT EXISTS courses (
    id UUID PRIMARY KEY
        DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL,

    title VARCHAR(255)
        NOT NULL,

    description TEXT,

    duration_minutes INTEGER
        NOT NULL
        DEFAULT 60,

    max_participants INTEGER
        NOT NULL
        DEFAULT 20,

    level VARCHAR(50)
        NOT NULL
        DEFAULT 'ALL_LEVELS',

    color VARCHAR(20),

    is_active BOOLEAN
        NOT NULL
        DEFAULT TRUE,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    updated_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    CONSTRAINT fk_courses_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_courses_tenant
ON courses(tenant_id);

CREATE INDEX IF NOT EXISTS idx_courses_active
ON courses(is_active);

COMMIT;
