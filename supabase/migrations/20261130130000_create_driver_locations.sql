CREATE TABLE public.driver_locations (
  driver_id uuid PRIMARY KEY
    REFERENCES public.drivers(driver_id)
    ON DELETE CASCADE,

  latitude double precision NOT NULL
    CHECK (latitude BETWEEN -90 AND 90),

  longitude double precision NOT NULL
    CHECK (longitude BETWEEN -180 AND 180),

  updated_at timestamptz NOT NULL DEFAULT now()
);


-- Maintain the timestamp on every location update.
CREATE OR REPLACE FUNCTION public.set_driver_location_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER driver_locations_set_updated_at
BEFORE INSERT OR UPDATE ON public.driver_locations
FOR EACH ROW
EXECUTE FUNCTION public.set_driver_location_updated_at();


-- Enable row-level security.
ALTER TABLE public.driver_locations
  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers can read their own location"
ON public.driver_locations
FOR SELECT
TO authenticated
USING (auth.uid() = driver_id);

CREATE POLICY "Drivers can insert their own location"
ON public.driver_locations
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = driver_id);

CREATE POLICY "Drivers can update their own location"
ON public.driver_locations
FOR UPDATE
TO authenticated
USING (auth.uid() = driver_id)
WITH CHECK (auth.uid() = driver_id);


-- No client-side delete permission.
REVOKE ALL ON public.driver_locations FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON public.driver_locations
TO authenticated;
