-- 1. A short haul code shown to people (like the shared Laster's hauls.code).
--    trip_id stays as the internal key; display_trip_id is dropped later,
--    once the Customer and Driver apps show the code instead.
-- 2. Production fare settings (base, per mile, minimum, size, stairs) edited in Admin.
-- 3. Database functions that replace the accept-trip, arrive-trip,
--    abort-trip-driver, calculate-fare and get-online-drivers edge functions.


-- ---------- 1. Haul code ----------

CREATE OR REPLACE FUNCTION public.new_haul_code()
RETURNS text
LANGUAGE sql
VOLATILE
SET search_path TO ''
AS $$
  -- 6 characters without look-alikes (no 0/O, 1/I/L).
  SELECT string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  FROM generate_series(1, 6);
$$;

ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS code text;
UPDATE public.trips SET code = public.new_haul_code() WHERE code IS NULL;
ALTER TABLE public.trips
  ALTER COLUMN code SET DEFAULT public.new_haul_code(),
  ALTER COLUMN code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS trips_code_key ON public.trips (code);


-- ---------- 2. Fare settings ----------

ALTER TABLE public.fare_settings
  ADD COLUMN IF NOT EXISTS base_fare_cents integer NOT NULL DEFAULT 3000 CHECK (base_fare_cents >= 0),
  ADD COLUMN IF NOT EXISTS per_mile_cents integer NOT NULL DEFAULT 175 CHECK (per_mile_cents >= 0),
  ADD COLUMN IF NOT EXISTS minimum_fare_cents integer NOT NULL DEFAULT 4000 CHECK (minimum_fare_cents >= 0),
  ADD COLUMN IF NOT EXISTS size_surcharge_cents jsonb NOT NULL
    DEFAULT '{"small":0,"medium":1000,"large":2500,"xl":4500}',
  ADD COLUMN IF NOT EXISTS stairs_surcharge_cents integer NOT NULL DEFAULT 1000 CHECK (stairs_surcharge_cents >= 0),
  ADD COLUMN IF NOT EXISTS test_fare_cents integer NOT NULL DEFAULT 50 CHECK (test_fare_cents > 0),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- The fare in dollars (trips.fare is in dollars) for a trip of p_miles.
-- Size and stairs surcharges are stored for the redesigned request form;
-- they are not applied until the Customer app asks for size and stairs.
CREATE OR REPLACE FUNCTION public.fare_for_miles(p_miles double precision)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  s public.fare_settings%ROWTYPE;
  v_cents numeric;
BEGIN
  IF p_miles IS NULL OR p_miles < 0 OR p_miles = 'Infinity'::double precision OR p_miles <> p_miles THEN
    RAISE EXCEPTION 'A valid trip distance is required.' USING HINT = 'INVALID_DISTANCE';
  END IF;

  SELECT * INTO s FROM public.fare_settings WHERE id = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fare settings are missing.' USING HINT = 'FARE_SETTINGS_MISSING';
  END IF;

  IF s.fare_model = 'TestFare' THEN
    v_cents := s.test_fare_cents;
  ELSIF s.fare_model = 'ProductionFare' THEN
    v_cents := greatest(s.base_fare_cents + s.per_mile_cents * p_miles::numeric, s.minimum_fare_cents);
  ELSE
    RAISE EXCEPTION 'Fare settings are invalid.' USING HINT = 'FARE_SETTINGS_INVALID';
  END IF;

  RETURN round(v_cents) / 100;
END;
$function$;

-- Replaces the calculate-fare edge function.
CREATE OR REPLACE FUNCTION public.quote_fare(p_miles double precision)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING HINT = 'NOT_AUTHENTICATED';
  END IF;
  RETURN public.fare_for_miles(p_miles);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_pricing()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED';
  END IF;

  RETURN (SELECT to_jsonb(f) FROM public.fare_settings AS f WHERE f.id = true)
    || jsonb_build_object(
      'driver_payout_percent',
      (SELECT p.setting_value::numeric FROM public.payment_settings AS p
       WHERE p.setting_key = 'driver_payout_percent')
    );
END;
$function$;

-- Saves fare settings and the driver's share in one step.
CREATE OR REPLACE FUNCTION public.admin_save_pricing(p_settings jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_percent numeric := (p_settings ->> 'driver_payout_percent')::numeric;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED';
  END IF;

  IF p_settings ->> 'fare_model' NOT IN ('ProductionFare', 'TestFare') THEN
    RAISE EXCEPTION 'Choose Production or Test.';
  END IF;

  IF v_percent IS NULL OR v_percent < 0 OR v_percent > 100 THEN
    RAISE EXCEPTION 'The driver share must be between 0 and 100 percent.';
  END IF;

  UPDATE public.fare_settings SET
    fare_model = p_settings ->> 'fare_model',
    base_fare_cents = (p_settings ->> 'base_fare_cents')::integer,
    per_mile_cents = (p_settings ->> 'per_mile_cents')::integer,
    minimum_fare_cents = (p_settings ->> 'minimum_fare_cents')::integer,
    size_surcharge_cents = p_settings -> 'size_surcharge_cents',
    stairs_surcharge_cents = (p_settings ->> 'stairs_surcharge_cents')::integer,
    test_fare_cents = (p_settings ->> 'test_fare_cents')::integer,
    updated_at = now()
  WHERE id = true;

  UPDATE public.payment_settings
  SET setting_value = round(v_percent, 2)::text, updated_at = now()
  WHERE setting_key = 'driver_payout_percent';
END;
$function$;


-- ---------- 3. Trip actions (were edge functions) ----------

-- Replaces accept-trip. Same checks as accept_trip_secure, but for the signed-in driver.
CREATE OR REPLACE FUNCTION public.accept_trip(
  p_trip_id text,
  p_driver_lat double precision,
  p_driver_lon double precision,
  p_distance_to_arrival double precision
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_driver_id uuid := auth.uid();
  v_driver public.drivers%ROWTYPE;
  v_trip public.trips%ROWTYPE;
BEGIN
  IF v_driver_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING HINT = 'NOT_AUTHENTICATED';
  END IF;

  IF p_trip_id IS NULL OR length(trim(p_trip_id)) = 0
     OR p_driver_lat IS NULL OR p_driver_lat < -90 OR p_driver_lat > 90
     OR p_driver_lon IS NULL OR p_driver_lon < -180 OR p_driver_lon > 180
     OR p_distance_to_arrival IS NULL OR p_distance_to_arrival < 0 THEN
    RAISE EXCEPTION 'Trip ID, location, and arrival distance are required.' USING HINT = 'INVALID_ARGUMENTS';
  END IF;

  -- Lock the driver to prevent simultaneous acceptance attempts.
  SELECT * INTO v_driver FROM public.drivers WHERE driver_id = v_driver_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A Laster driver account is required.' USING HINT = 'DRIVER_NOT_FOUND';
  END IF;

  IF v_driver.account_status IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Your driver account is not active. Please check your account status.' USING HINT = 'DRIVER_NOT_ACTIVE';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.trips
    WHERE driver_id = v_driver_id
      AND status IN ('Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination')
  ) THEN
    RAISE EXCEPTION 'You can only accept one trip at a time.' USING HINT = 'DRIVER_HAS_ACTIVE_TRIP';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE trip_id = p_trip_id FOR UPDATE;
  IF NOT FOUND OR v_trip.status IS DISTINCT FROM 'Requested' THEN
    RAISE EXCEPTION 'This trip is no longer available.' USING HINT = 'TRIP_NOT_REQUESTED';
  END IF;

  IF v_trip.payment_status IS DISTINCT FROM 'authorized' THEN
    RAISE EXCEPTION 'This trip does not have an authorized payment.' USING HINT = 'PAYMENT_NOT_AUTHORIZED';
  END IF;

  UPDATE public.trips
  SET driver_id = v_driver_id,
      driver_first_name = v_driver.first_name,
      truck = concat_ws(' ', v_driver.make, v_driver.model),
      truck_photo = v_driver.truck_photo,
      driver_location_at_acceptance_lat = p_driver_lat,
      driver_location_at_acceptance_lon = p_driver_lon,
      distance_to_arrival = p_distance_to_arrival,
      status = 'Accepted'
  WHERE trip_id = v_trip.trip_id;

  RETURN jsonb_build_object('trip_id', v_trip.trip_id, 'driver_id', v_driver_id, 'status', 'Accepted');
END;
$function$;

-- Replaces arrive-trip: the assigned driver must be within 500 m of the next stop.
CREATE OR REPLACE FUNCTION public.arrive_trip(
  p_trip_id text,
  p_driver_lat double precision,
  p_driver_lon double precision
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_driver_id uuid := auth.uid();
  v_trip public.trips%ROWTYPE;
  v_lat double precision;
  v_lon double precision;
  v_next text;
  v_place text;
  v_meters double precision;
BEGIN
  IF v_driver_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING HINT = 'NOT_AUTHENTICATED';
  END IF;

  IF p_trip_id IS NULL OR length(trim(p_trip_id)) = 0
     OR p_driver_lat IS NULL OR p_driver_lat < -90 OR p_driver_lat > 90
     OR p_driver_lon IS NULL OR p_driver_lon < -180 OR p_driver_lon > 180 THEN
    RAISE EXCEPTION 'Valid trip and location information is required.' USING HINT = 'INVALID_ARGUMENTS';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE trip_id = p_trip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found.' USING HINT = 'TRIP_NOT_FOUND';
  END IF;

  IF v_trip.driver_id IS DISTINCT FROM v_driver_id THEN
    RAISE EXCEPTION 'You are not assigned to this trip.' USING HINT = 'NOT_ASSIGNED';
  END IF;

  IF v_trip.status = 'Accepted' THEN
    v_lat := v_trip.trip_from_lat; v_lon := v_trip.trip_from_lon;
    v_next := 'ArrivedAtPickup'; v_place := 'pickup';
  ELSIF v_trip.status = 'ArrivedAtPickup' THEN
    v_lat := v_trip.trip_to_lat; v_lon := v_trip.trip_to_lon;
    v_next := 'ArrivedAtDestination'; v_place := 'destination';
  ELSE
    RAISE EXCEPTION 'This trip is not awaiting an arrival update.' USING HINT = 'NOT_AWAITING_ARRIVAL';
  END IF;

  IF v_lat IS NULL OR v_lon IS NULL THEN
    RAISE EXCEPTION 'The % coordinates are missing.', v_place USING HINT = 'COORDINATES_MISSING';
  END IF;

  -- Haversine distance in meters.
  v_meters := 2 * 6371000 * asin(sqrt(
    power(sin(radians(v_lat - p_driver_lat) / 2), 2) +
    cos(radians(p_driver_lat)) * cos(radians(v_lat)) *
    power(sin(radians(v_lon - p_driver_lon) / 2), 2)
  ));

  IF v_meters > 500 THEN
    RAISE EXCEPTION 'You must be within 500 meters of the % location.', v_place
      USING HINT = 'TOO_FAR', DETAIL = round(v_meters)::text;
  END IF;

  UPDATE public.trips SET status = v_next WHERE trip_id = v_trip.trip_id;

  RETURN jsonb_build_object('trip_id', v_trip.trip_id, 'status', v_next);
END;
$function$;

-- Replaces abort-trip-driver: the trip goes back to Requested for other drivers.
CREATE OR REPLACE FUNCTION public.driver_abort_trip(p_trip_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_driver_id uuid := auth.uid();
  v_trip public.trips%ROWTYPE;
BEGIN
  IF v_driver_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING HINT = 'NOT_AUTHENTICATED';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE trip_id = p_trip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found.' USING HINT = 'TRIP_NOT_FOUND';
  END IF;

  IF v_trip.driver_id IS DISTINCT FROM v_driver_id
     OR v_trip.status NOT IN ('Accepted', 'ArrivedAtPickup') THEN
    RAISE EXCEPTION 'Only the assigned driver can abort an Accepted trip.' USING HINT = 'NOT_ASSIGNED';
  END IF;

  UPDATE public.trips
  SET status = 'Requested',
      driver_id = NULL,
      driver_first_name = '',
      aborted_by_driver_id = v_driver_id
  WHERE trip_id = v_trip.trip_id;

  RETURN jsonb_build_object('trip_id', v_trip.trip_id, 'status', 'Requested', 'payment_status', v_trip.payment_status);
END;
$function$;

-- Replaces get-online-drivers (used by the public website):
-- approximate positions of drivers seen in the last 5 minutes, nothing else.
CREATE OR REPLACE FUNCTION public.get_online_drivers()
RETURNS TABLE (latitude double precision, longitude double precision)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT round(l.latitude::numeric, 2)::double precision,
         round(l.longitude::numeric, 2)::double precision
  FROM public.driver_locations AS l
  WHERE l.updated_at > now() - interval '5 minutes'
    AND l.latitude BETWEEN -90 AND 90
    AND l.longitude BETWEEN -180 AND 180;
$$;


-- ---------- Permissions ----------

REVOKE ALL ON FUNCTION public.new_haul_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fare_for_miles(double precision) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fare_for_miles(double precision) TO service_role;

REVOKE ALL ON FUNCTION public.quote_fare(double precision) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_get_pricing() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_save_pricing(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.accept_trip(text, double precision, double precision, double precision) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.arrive_trip(text, double precision, double precision) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.driver_abort_trip(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quote_fare(double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_pricing() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_pricing(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_trip(text, double precision, double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.arrive_trip(text, double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.driver_abort_trip(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_online_drivers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_online_drivers() TO anon, authenticated;
