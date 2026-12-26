-- Migration 048: contact and insurance details belong to the account
-- DEV ONLY. Requires a backup and a dry run before execution.
-- People with a login maintain their details themselves, once for all studios.
-- What owners have recorded for them so far moves to the account (the latest
-- entry, if several studios have one); only the internal remarks stay in
-- studio_persons. People without login keep their complete record there.

BEGIN;

DO $guard$
BEGIN
  IF current_database() <> 'shantiman_dev' THEN
    RAISE EXCEPTION 'Unexpected database: %', current_database();
  END IF;

  IF to_regclass('public.user_details') IS NOT NULL THEN
    RAISE EXCEPTION 'user_details already exists';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.studio_persons sp
    INNER JOIN public.users u ON u.id = sp.user_id
    WHERE (sp.email IS NULL) <> (u.managed_by_tenant_id IS NULL)
  ) THEN
    RAISE EXCEPTION 'studio_persons.email does not match the kind of user';
  END IF;
END
$guard$;

CREATE TABLE public.user_details (
  user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  phone varchar(30) NOT NULL,
  street varchar(255) NOT NULL,
  zip_code varchar(10) NOT NULL,
  city varchar(100) NOT NULL,
  ahv_number char(13),
  health_insurer varchar(150),
  insurance_number varchar(50),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_user_details_ahv CHECK (ahv_number ~ '^756[0-9]{10}$')
);

INSERT INTO public.user_details (
  user_id, phone, street, zip_code, city,
  ahv_number, health_insurer, insurance_number, created_at, updated_at
)
SELECT DISTINCT ON (user_id)
  user_id, phone, street, zip_code, city,
  ahv_number, health_insurer, insurance_number, created_at, updated_at
FROM public.studio_persons
WHERE email IS NULL
ORDER BY user_id, updated_at DESC;

ALTER TABLE public.studio_persons
  ALTER COLUMN phone DROP NOT NULL,
  ALTER COLUMN street DROP NOT NULL,
  ALTER COLUMN zip_code DROP NOT NULL,
  ALTER COLUMN city DROP NOT NULL;

UPDATE public.studio_persons
SET phone = NULL, street = NULL, zip_code = NULL, city = NULL,
    ahv_number = NULL, health_insurer = NULL, insurance_number = NULL
WHERE email IS NULL;

-- Either the complete record of a person without login, or only remarks.
ALTER TABLE public.studio_persons
  ADD CONSTRAINT ck_studio_persons_details CHECK (
    CASE WHEN email IS NULL
      THEN num_nonnulls(phone, street, zip_code, city,
                        ahv_number, health_insurer, insurance_number) = 0
      ELSE num_nulls(phone, street, zip_code, city) = 0
    END
  );

COMMIT;
