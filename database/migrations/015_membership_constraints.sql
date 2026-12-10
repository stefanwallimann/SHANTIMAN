BEGIN;

-- =====================================================
-- membership_products.type
-- =====================================================

ALTER TABLE membership_products
ADD CONSTRAINT chk_membership_products_type
CHECK (
    type IN (
        'CREDIT_PACK',
        'PERIOD_MEMBERSHIP',
        'FLEX_MEMBERSHIP',
        'UNLIMITED_MEMBERSHIP'
    )
);

-- =====================================================
-- membership_products.usage_period
-- =====================================================

ALTER TABLE membership_products
ADD CONSTRAINT chk_membership_products_usage_period
CHECK (
    usage_period IS NULL
    OR usage_period IN (
        'DAY',
        'WEEK',
        'MONTH',
        'YEAR'
    )
);

-- =====================================================
-- memberships.status
-- =====================================================

ALTER TABLE memberships
ADD CONSTRAINT chk_memberships_status
CHECK (
    status IN (
        'ACTIVE',
        'PAUSED',
        'EXPIRED',
        'CANCELLED'
    )
);

COMMIT;
