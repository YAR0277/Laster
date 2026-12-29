-- In-app chat between the customer and the driver of a haul (ported from the
-- shared design's messages table), and the driver's phone for the customer's
-- Call / Text buttons.

-- 1. Messages. Kept with the haul: removed when the haul row is removed.
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id text NOT NULL REFERENCES public.trips (trip_id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX messages_trip_idx ON public.messages (trip_id, created_at);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- The haul's customer and driver read its messages (the trips rules decide
-- which hauls each can see); admins read all.
CREATE POLICY "Haul customer and driver can read messages"
ON public.messages
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.trips t
    WHERE t.trip_id = messages.trip_id
      AND (t.customer_id = auth.uid() OR t.driver_id = auth.uid())
  )
);

-- They write while a driver has the haul and it is not over.
CREATE POLICY "Haul customer and driver can send during the haul"
ON public.messages
FOR INSERT
TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.trips t
    WHERE t.trip_id = messages.trip_id
      AND t.driver_id IS NOT NULL
      AND (t.customer_id = auth.uid() OR t.driver_id = auth.uid())
      AND t.status IN ('Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination')
  )
);

REVOKE ALL ON public.messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- 2. The driver's phone, for the customer of a haul in progress only.
CREATE OR REPLACE FUNCTION public.trip_driver_phone(p_trip_id text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d.phone
  FROM public.trips t
  JOIN public.drivers d ON d.driver_id = t.driver_id
  WHERE t.trip_id = p_trip_id
    AND t.customer_id = auth.uid()
    AND t.status IN ('Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination');
$$;

REVOKE ALL ON FUNCTION public.trip_driver_phone(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trip_driver_phone(text) TO authenticated;
