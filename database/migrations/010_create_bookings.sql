BEGIN;

CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY
        DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL,

    session_id UUID NOT NULL,

    user_id UUID NOT NULL,

    status VARCHAR(50)
        NOT NULL
        DEFAULT 'BOOKED',

    booked_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    cancelled_at TIMESTAMP,

    notes TEXT,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    updated_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    CONSTRAINT fk_bookings_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_bookings_session
        FOREIGN KEY (session_id)
        REFERENCES course_sessions(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_bookings_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bookings_tenant
ON bookings(tenant_id);

CREATE INDEX IF NOT EXISTS idx_bookings_session
ON bookings(session_id);

CREATE INDEX IF NOT EXISTS idx_bookings_user
ON bookings(user_id);

CREATE INDEX IF NOT EXISTS idx_bookings_status
ON bookings(status);

CREATE INDEX IF NOT EXISTS idx_bookings_booked_at
ON bookings(booked_at);

COMMIT;
