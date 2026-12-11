
-- Allow a customer to read only the location of the driver
-- assigned to that customer's accepted trip.

CREATE POLICY "Customers can read assigned driver location"
ON public.driver_locations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.trips
    WHERE trips.driver_id = driver_locations.driver_id
      AND trips.customer_id = auth.uid()
      AND trips.status = 'Accepted'
  )
);

-- Add driver_locations to Realtime if it is not already included.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_publication
    WHERE pubname = 'supabase_realtime'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'driver_locations'
  ) THEN
    ALTER PUBLICATION supabase_realtime
      ADD TABLE public.driver_locations;
  END IF;
END;
$$;
