BEGIN;

CREATE TABLE attendances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    booking_id UUID NOT NULL
        REFERENCES bookings(id)
        ON DELETE CASCADE,

    session_id UUID NOT NULL,

    user_id UUID NOT NULL,

    membership_id UUID,

    status VARCHAR(50) NOT NULL,

    checked_in_at TIMESTAMP,

    completed_at TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attendances_tenant
ON attendances(tenant_id);

CREATE INDEX idx_attendances_booking
ON attendances(booking_id);

CREATE INDEX idx_attendances_user
ON attendances(user_id);

COMMIT;
