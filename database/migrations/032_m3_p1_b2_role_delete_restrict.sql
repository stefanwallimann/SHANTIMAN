-- SHANTIMAN M3-P1-B2-A3-C2-B4-C2-B
-- Migration 032: protect role assignments from cascading role deletion
-- DEV ONLY. Historical migrations remain unchanged.
-- Requires a controlled preflight and backup before execution.

BEGIN;

DO $guard$
DECLARE
  v_tenant_fk text;
  v_user_fk text;
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  SELECT pg_get_constraintdef(oid) INTO v_tenant_fk
  FROM pg_constraint
  WHERE conrelid = 'public.tenant_user_roles'::regclass
    AND conname = 'fk_tenant_user_roles_role'
    AND contype = 'f';

  IF v_tenant_fk IS DISTINCT FROM
     'FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE' THEN
    RAISE EXCEPTION 'Unexpected tenant_user_roles FK: %', v_tenant_fk;
  END IF;

  SELECT pg_get_constraintdef(oid) INTO v_user_fk
  FROM pg_constraint
  WHERE conrelid = 'public.user_roles'::regclass
    AND conname = 'FK_13380e7efec83468d73fc37938e'
    AND contype = 'f';

  IF v_user_fk IS DISTINCT FROM
     'FOREIGN KEY ("rolesId") REFERENCES roles(id) ON UPDATE CASCADE ON DELETE CASCADE' THEN
    RAISE EXCEPTION 'Unexpected user_roles FK: %', v_user_fk;
  END IF;
END
$guard$;

ALTER TABLE public.tenant_user_roles
  DROP CONSTRAINT fk_tenant_user_roles_role;
ALTER TABLE public.tenant_user_roles
  ADD CONSTRAINT fk_tenant_user_roles_role
  FOREIGN KEY (role_id) REFERENCES public.roles(id)
  ON DELETE RESTRICT;

ALTER TABLE public.user_roles
  DROP CONSTRAINT "FK_13380e7efec83468d73fc37938e";
ALTER TABLE public.user_roles
  ADD CONSTRAINT "FK_13380e7efec83468d73fc37938e"
  FOREIGN KEY ("rolesId") REFERENCES public.roles(id)
  ON UPDATE CASCADE ON DELETE RESTRICT;

DO $verify$
DECLARE
  v_tenant_fk text;
  v_user_fk text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_tenant_fk
  FROM pg_constraint
  WHERE conrelid = 'public.tenant_user_roles'::regclass
    AND conname = 'fk_tenant_user_roles_role';
  SELECT pg_get_constraintdef(oid) INTO v_user_fk
  FROM pg_constraint
  WHERE conrelid = 'public.user_roles'::regclass
    AND conname = 'FK_13380e7efec83468d73fc37938e';
  IF v_tenant_fk IS DISTINCT FROM
     'FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT'
     OR v_user_fk IS DISTINCT FROM
     'FOREIGN KEY ("rolesId") REFERENCES roles(id) ON UPDATE CASCADE ON DELETE RESTRICT' THEN
    RAISE EXCEPTION 'Post-migration FK verification failed: %, %', v_tenant_fk, v_user_fk;
  END IF;
END
$verify$;

COMMIT;
