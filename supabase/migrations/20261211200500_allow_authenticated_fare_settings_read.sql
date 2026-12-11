DROP POLICY "Admins can read fare settings"
ON public.fare_settings;

CREATE POLICY "Authenticated users can read fare settings"
ON public.fare_settings
FOR SELECT
TO authenticated
USING (true);