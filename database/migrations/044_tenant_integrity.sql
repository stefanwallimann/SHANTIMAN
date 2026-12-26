-- Migration 044: database rules that keep the data of studios apart
-- DEV ONLY. Requires a backup and a dry run before execution.
-- Adds foreign keys to notifications, memberships, membership_transactions
-- and audit_logs, and drops the unused table registration_requests.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF to_regclass('public.registration_requests') IS NULL THEN
    RAISE EXCEPTION 'registration_requests is missing; already migrated?';
  END IF;

  -- The seven known rows are old test registrations.
  IF (SELECT count(*) FROM public.registration_requests) > 7 THEN
    RAISE EXCEPTION 'registration_requests contains unexpected rows';
  END IF;
END
$guard$;

-- The bell reads the notifications of a user across all studios.
CREATE INDEX idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

ALTER TABLE public.notifications
  ADD CONSTRAINT fk_notifications_tenant
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE public.membership_products
  ADD CONSTRAINT uq_membership_products_tenant_id UNIQUE (tenant_id, id);

ALTER TABLE public.memberships
  ADD CONSTRAINT uq_memberships_tenant_id UNIQUE (tenant_id, id);

-- NO ACTION, not RESTRICT: a used product or studio member cannot be deleted
-- alone, but deleting the whole studio still works.
ALTER TABLE public.memberships
  DROP CONSTRAINT memberships_membership_product_id_fkey,
  ADD CONSTRAINT fk_memberships_product
    FOREIGN KEY (tenant_id, membership_product_id)
    REFERENCES public.membership_products(tenant_id, id),
  ADD CONSTRAINT fk_memberships_studio_member
    FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users(tenant_id, user_id);

ALTER TABLE public.membership_transactions
  DROP CONSTRAINT membership_transactions_membership_id_fkey,
  ADD CONSTRAINT fk_membership_transactions_membership
    FOREIGN KEY (tenant_id, membership_id)
    REFERENCES public.memberships(tenant_id, id) ON DELETE CASCADE;

-- Audit entries outlive the studio and the user.
ALTER TABLE public.audit_logs
  ADD CONSTRAINT fk_audit_logs_tenant
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_audit_logs_user
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

DROP TABLE public.registration_requests;
DROP TYPE public.registration_status;

COMMIT;
