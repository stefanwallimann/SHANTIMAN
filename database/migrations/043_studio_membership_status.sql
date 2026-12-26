-- Migration 043: status of a user's membership in a studio
-- DEV ONLY. Requires a backup and a dry run before execution.
-- Existing memberships become ACTIVE. Roles now require a membership.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tenant_users'
      AND column_name = 'status'
  ) THEN
    RAISE EXCEPTION 'tenant_users.status already exists';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tenant_user_roles tur
    WHERE NOT EXISTS (
      SELECT 1 FROM public.tenant_users tu
      WHERE tu.tenant_id = tur.tenant_id AND tu.user_id = tur.user_id
    )
  ) THEN
    RAISE EXCEPTION 'Roles without a studio membership exist';
  END IF;
END
$guard$;

ALTER TABLE public.tenant_users
  ADD COLUMN status varchar(16) NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN ended_at timestamptz,
  ADD CONSTRAINT ck_tenant_users_status CHECK (
    (status = 'ACTIVE' AND ended_at IS NULL)
    OR (status = 'ENDED' AND ended_at IS NOT NULL)
  );

ALTER TABLE public.tenant_user_roles
  ADD CONSTRAINT fk_tenant_user_roles_membership
    FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users(tenant_id, user_id)
    ON DELETE CASCADE;

COMMIT;
