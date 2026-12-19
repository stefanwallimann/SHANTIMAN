-- SHANTIMAN 020: additive studio profile fields
-- Run manually against TEST first. Never auto-run at application startup.
BEGIN;
ALTER TABLE public.tenants
  ADD COLUMN description text,
  ADD COLUMN active_participants_count integer,
  ADD COLUMN active_trainers_count integer,
  ADD COLUMN health_insurance_recognized boolean,
  ADD COLUMN health_insurance_details text,
  ADD COLUMN google_maps_url text;
ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_description_length_chk CHECK (description IS NULL OR char_length(description) <= 1000),
  ADD CONSTRAINT tenants_active_participants_count_chk CHECK (active_participants_count IS NULL OR active_participants_count >= 0),
  ADD CONSTRAINT tenants_active_trainers_count_chk CHECK (active_trainers_count IS NULL OR active_trainers_count >= 0),
  ADD CONSTRAINT tenants_health_insurance_details_length_chk CHECK (health_insurance_details IS NULL OR char_length(health_insurance_details) <= 1000),
  ADD CONSTRAINT tenants_health_insurance_details_state_chk CHECK (health_insurance_recognized IS TRUE OR health_insurance_details IS NULL),
  ADD CONSTRAINT tenants_google_maps_url_length_chk CHECK (google_maps_url IS NULL OR char_length(google_maps_url) <= 2048);
COMMIT;
