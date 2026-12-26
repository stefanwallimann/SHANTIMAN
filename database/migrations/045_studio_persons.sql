-- Migration 045: people a studio administers who have no login
-- DEV ONLY. Requires a backup and a dry run before execution.
-- Such a person is a user without email and password, tied to one studio.
-- Contact and insurance details are kept in studio_persons.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF to_regclass('public.studio_persons') IS NOT NULL THEN
    RAISE EXCEPTION 'studio_persons already exists';
  END IF;
END
$guard$;

ALTER TABLE public.users
  ADD COLUMN managed_by_tenant_id uuid,
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN "passwordHash" DROP NOT NULL,
  ADD CONSTRAINT fk_users_managed_by_tenant
    FOREIGN KEY (managed_by_tenant_id) REFERENCES public.tenants(id),
  ADD CONSTRAINT uq_users_id_managed_by_tenant
    UNIQUE (id, managed_by_tenant_id),
  -- An account always has both, a person without login neither.
  ADD CONSTRAINT ck_users_login CHECK (
    (managed_by_tenant_id IS NULL
      AND email IS NOT NULL AND "passwordHash" IS NOT NULL)
    OR (managed_by_tenant_id IS NOT NULL
      AND email IS NULL AND "passwordHash" IS NULL)
  );

CREATE TABLE public.studio_persons (
  user_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  email varchar(255) NOT NULL,
  phone varchar(30) NOT NULL,
  street varchar(255) NOT NULL,
  zip_code varchar(10) NOT NULL,
  city varchar(100) NOT NULL,
  remarks varchar(2000),
  ahv_number char(13),
  health_insurer varchar(150),
  insurance_number varchar(50),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_studio_persons_ahv
    CHECK (ahv_number ~ '^756[0-9]{10}$'),
  CONSTRAINT fk_studio_persons_membership
    FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users(tenant_id, user_id) ON DELETE CASCADE,
  -- Only for people without login, and only in the studio that manages them.
  CONSTRAINT fk_studio_persons_managed_user
    FOREIGN KEY (user_id, tenant_id)
    REFERENCES public.users(id, managed_by_tenant_id) ON DELETE CASCADE
);

CREATE INDEX idx_studio_persons_tenant ON public.studio_persons (tenant_id);

COMMIT;
