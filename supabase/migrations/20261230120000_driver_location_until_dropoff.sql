-- The customer sees their driver's location for the whole haul: on the way to
-- pickup (Accepted), while loading (ArrivedAtPickup, which also covers the
-- drive to drop-off) and at drop-off (ArrivedAtDestination). Before, only
-- Accepted was allowed, so the truck on the customer's map stopped at pickup
-- although the app shows it until drop-off.
DROP POLICY IF EXISTS "Customers can read assigned driver location" ON public.driver_locations;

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
      AND trips.status IN ('Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination')
  )
);
