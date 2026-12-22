-- SHANTIMAN M3-P1-B1-C6
-- Membership-specific permissions
-- DEV migration
-- Historical migrations remain unchanged.

BEGIN;

-- Ensure the intended role exists.

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION
      'Unexpected database: %',
      current_database();
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM roles
    WHERE name = 'BUSINESS_OWNER'
  ) THEN
    RAISE EXCEPTION
      'BUSINESS_OWNER role missing';
  END IF;
END
$guard$;

-- Create exactly four membership permissions.

INSERT INTO permissions (name, description)
VALUES
  (
    'memberships.read',
    'Read tenant memberships'
  ),
  (
    'memberships.create',
    'Create tenant memberships'
  ),
  (
    'memberships.adjust_credits',
    'Adjust membership credits'
  ),
  (
    'memberships.transactions.read',
    'Read membership transactions'
  )
ON CONFLICT (name) DO NOTHING;

-- Assign exclusively to BUSINESS_OWNER.

INSERT INTO role_permissions (
  role_id,
  permission_id
)
SELECT
  r.id,
  p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'BUSINESS_OWNER'
  AND p.name IN (
    'memberships.read',
    'memberships.create',
    'memberships.adjust_credits',
    'memberships.transactions.read'
  )
ON CONFLICT DO NOTHING;

COMMIT;
