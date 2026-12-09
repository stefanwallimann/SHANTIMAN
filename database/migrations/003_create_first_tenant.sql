BEGIN;

INSERT INTO tenants (
    slug,
    name,
    timezone
)
VALUES (
    'joymotion',
    'Joymotion',
    'Europe/Zurich'
)
ON CONFLICT (slug) DO NOTHING;

COMMIT;
