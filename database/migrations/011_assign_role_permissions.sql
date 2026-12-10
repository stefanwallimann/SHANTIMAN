BEGIN;

-- =====================================================
-- ADMIN
-- =====================================================

INSERT INTO role_permissions (role_id, permission_id)
SELECT
    r.id,
    p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'ADMIN'
ON CONFLICT DO NOTHING;

-- =====================================================
-- BUSINESS_OWNER
-- =====================================================

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p
    ON p.name IN (
        'users.read',

        'courses.read',
        'courses.create',
        'courses.update',
        'courses.delete',

        'bookings.read',
        'bookings.create',
        'bookings.cancel',

        'content.publish',
        'content.unpublish',

        'settings.manage'
    )
WHERE r.name = 'BUSINESS_OWNER'
ON CONFLICT DO NOTHING;

-- =====================================================
-- TRAINER
-- =====================================================

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p
    ON p.name IN (
        'courses.read',

        'bookings.read',

        'content.publish'
    )
WHERE r.name = 'TRAINER'
ON CONFLICT DO NOTHING;

-- =====================================================
-- MEMBER
-- =====================================================

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p
    ON p.name IN (
        'courses.read',

        'bookings.create',
        'bookings.cancel'
    )
WHERE r.name = 'MEMBER'
ON CONFLICT DO NOTHING;

-- =====================================================
-- GUEST_MEMBER
-- =====================================================

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p
    ON p.name IN (
        'courses.read'
    )
WHERE r.name = 'GUEST_MEMBER'
ON CONFLICT DO NOTHING;

COMMIT;
