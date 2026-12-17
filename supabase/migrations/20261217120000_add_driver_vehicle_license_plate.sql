ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS license_plate_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS license_plate_state text NOT NULL DEFAULT '';
