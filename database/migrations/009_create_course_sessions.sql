BEGIN;

CREATE TABLE IF NOT EXISTS course_sessions (
    id UUID PRIMARY KEY
        DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL,

    course_id UUID NOT NULL,

    location_id UUID NOT NULL,

    staff_id UUID NOT NULL,

    start_at TIMESTAMP NOT NULL,

    end_at TIMESTAMP NOT NULL,

    max_participants INTEGER
        NOT NULL,

    status VARCHAR(50)
        NOT NULL
        DEFAULT 'SCHEDULED',

    notes TEXT,

    created_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    updated_at TIMESTAMP
        NOT NULL
        DEFAULT NOW(),

    CONSTRAINT fk_course_sessions_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_course_sessions_course
        FOREIGN KEY (course_id)
        REFERENCES courses(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_course_sessions_location
        FOREIGN KEY (location_id)
        REFERENCES tenant_locations(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_course_sessions_staff
        FOREIGN KEY (staff_id)
        REFERENCES tenant_staff(id)
        ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_course_sessions_tenant
ON course_sessions(tenant_id);

CREATE INDEX IF NOT EXISTS idx_course_sessions_course
ON course_sessions(course_id);

CREATE INDEX IF NOT EXISTS idx_course_sessions_start
ON course_sessions(start_at);

CREATE INDEX IF NOT EXISTS idx_course_sessions_status
ON course_sessions(status);

COMMIT;
