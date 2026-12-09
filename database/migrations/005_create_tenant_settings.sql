BEGIN;

CREATE TABLE IF NOT EXISTS tenant_settings (
    tenant_id UUID PRIMARY KEY,

    default_language VARCHAR(10)
        NOT NULL
        DEFAULT 'de',

    booking_window_days INTEGER
        NOT NULL
        DEFAULT 30,

    cancellation_hours INTEGER
        NOT NULL
        DEFAULT 24,

    waitlist_enabled BOOLEAN
        NOT NULL
        DEFAULT TRUE,

    public_registration BOOLEAN
        NOT NULL
        DEFAULT TRUE,

    default_max_participants INTEGER
        NOT NULL
        DEFAULT 20,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    updated_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    CONSTRAINT fk_tenant_settings_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE
);

COMMIT;
