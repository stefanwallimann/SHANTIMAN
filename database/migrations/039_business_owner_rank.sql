-- Migration 039: one PRIMARY and at most one SECONDARY BUSINESS_OWNER per studio
-- DEV ONLY. Requires a backup and a dry run before execution.
-- Backfill: the longest-standing owner of a studio becomes PRIMARY.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF (SELECT count(*) FROM public.roles
      WHERE name = 'BUSINESS_OWNER' AND tenant_id IS NULL AND is_system_role) <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one BUSINESS_OWNER system role';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tenant_user_roles tur
    JOIN public.roles r ON r.id = tur.role_id
    WHERE r.name = 'BUSINESS_OWNER'
    GROUP BY tur.tenant_id HAVING count(*) > 2
  ) THEN
    RAISE EXCEPTION 'A studio has more than two BUSINESS_OWNER assignments';
  END IF;
END
$guard$;

ALTER TABLE public.tenant_user_roles
  ADD COLUMN owner_rank varchar(16),
  ADD CONSTRAINT chk_tenant_user_roles_owner_rank
    CHECK (owner_rank IN ('PRIMARY', 'SECONDARY'));

UPDATE public.tenant_user_roles tur
SET owner_rank = ranked.owner_rank
FROM (
  SELECT a.tenant_id, a.user_id, a.role_id,
         CASE row_number() OVER (
           PARTITION BY a.tenant_id ORDER BY a.created_at, a.user_id
         ) WHEN 1 THEN 'PRIMARY' ELSE 'SECONDARY' END AS owner_rank
  FROM public.tenant_user_roles a
  JOIN public.roles r ON r.id = a.role_id
  WHERE r.name = 'BUSINESS_OWNER'
) ranked
WHERE tur.tenant_id = ranked.tenant_id
  AND tur.user_id = ranked.user_id
  AND tur.role_id = ranked.role_id;

-- Each rank exists at most once per studio, which limits a studio to two owners.
CREATE UNIQUE INDEX uq_tenant_user_roles_owner_rank
  ON public.tenant_user_roles (tenant_id, owner_rank)
  WHERE owner_rank IS NOT NULL;

COMMIT;
