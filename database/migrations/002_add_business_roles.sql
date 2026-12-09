BEGIN;

INSERT INTO roles (
    id,
    name,
    description
)
SELECT
    uuid_generate_v4(),
    'BUSINESS_OWNER',
    'Owner of a tenant business'
WHERE NOT EXISTS (
    SELECT 1
    FROM roles
    WHERE name = 'BUSINESS_OWNER'
);

INSERT INTO roles (
    id,
    name,
    description
)
SELECT
    uuid_generate_v4(),
    'GUEST_MEMBER',
    'Guest member with limited access'
WHERE NOT EXISTS (
    SELECT 1
    FROM roles
    WHERE name = 'GUEST_MEMBER'
);

COMMIT;
