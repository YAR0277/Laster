-- Store the active Fare Model.
-- The default is ProductionFare.

CREATE TABLE public.fare_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  fare_model text NOT NULL DEFAULT 'ProductionFare'
    CHECK (fare_model IN ('ProductionFare', 'TestFare'))
);

INSERT INTO public.fare_settings (id, fare_model)
VALUES (true, 'ProductionFare');

-- Restrict access to administrators.
ALTER TABLE public.fare_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read fare settings"
ON public.fare_settings
FOR SELECT
TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins can update fare settings"
ON public.fare_settings
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

REVOKE ALL ON public.fare_settings FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.fare_settings TO authenticated;
GRANT UPDATE (fare_model) ON public.fare_settings TO authenticated;