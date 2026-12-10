#!/bin/bash

cat > create-missing-business-tables.sql <<'SQL'
CREATE TABLE IF NOT EXISTS waitlists (
    id uuid PRIMARY KEY
        DEFAULT uuid_generate_v4(),

    tenant_id uuid NOT NULL,

    session_id uuid NOT NULL,

    user_id uuid NOT NULL,

    position integer NOT NULL,

    created_at timestamp
        DEFAULT now(),

    updated_at timestamp
        DEFAULT now()
);

CREATE INDEX IF NOT EXISTS
idx_waitlists_tenant_session
ON waitlists (
    tenant_id,
    session_id
);

CREATE INDEX IF NOT EXISTS
idx_waitlists_session_position
ON waitlists (
    session_id,
    position
);

CREATE TABLE IF NOT EXISTS notifications (
    id uuid PRIMARY KEY
        DEFAULT uuid_generate_v4(),

    tenant_id uuid NOT NULL,

    user_id uuid NOT NULL,

    type varchar(100) NOT NULL,

    title varchar(255) NOT NULL,

    message text NOT NULL,

    status varchar(50) NOT NULL,

    created_at timestamp
        DEFAULT now(),

    sent_at timestamp NULL
);

CREATE INDEX IF NOT EXISTS
idx_notifications_tenant_user
ON notifications (
    tenant_id,
    user_id
);

CREATE INDEX IF NOT EXISTS
idx_notifications_tenant_status
ON notifications (
    tenant_id,
    status
);

CREATE INDEX IF NOT EXISTS
idx_notifications_created
ON notifications (
    created_at DESC
);
SQL

docker exec -i shantiman-postgres \
psql -U postgres -d shantiman_dev \
< create-missing-business-tables.sql

echo ""
echo "✅ waitlists created"
echo "✅ notifications created"
echo ""
