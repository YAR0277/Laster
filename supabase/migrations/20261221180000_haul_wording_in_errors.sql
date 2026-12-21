-- Haul is the only operative word: database error messages that reach the
-- apps say "haul" instead of "trip". Only the RAISE EXCEPTION texts change.

CREATE OR REPLACE FUNCTION public.fare_for_miles(p_miles double precision)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  s public.fare_settings%ROWTYPE;
  v_cents numeric;
BEGIN
  IF p_miles IS NULL OR p_miles < 0 OR p_miles = 'Infinity'::double precision OR p_miles <> p_miles THEN
    RAISE EXCEPTION 'A valid haul distance is required.' USING HINT = 'INVALID_DISTANCE';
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

  RETURN round(round(v_cents) / 100, 2);
END;
$function$;

CREATE OR REPLACE FUNCTION public.accept_trip(p_trip_id text, p_driver_lat double precision, p_driver_lon double precision, p_distance_to_arrival double precision)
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
    RAISE EXCEPTION 'Haul ID, location, and arrival distance are required.' USING HINT = 'INVALID_ARGUMENTS';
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
    RAISE EXCEPTION 'You can only accept one haul at a time.' USING HINT = 'DRIVER_HAS_ACTIVE_TRIP';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE trip_id = p_trip_id FOR UPDATE;
  IF NOT FOUND OR v_trip.status IS DISTINCT FROM 'Requested' THEN
    RAISE EXCEPTION 'This haul is no longer available.' USING HINT = 'TRIP_NOT_REQUESTED';
  END IF;

  IF v_trip.payment_status IS DISTINCT FROM 'authorized' THEN
    RAISE EXCEPTION 'This haul does not have an authorized payment.' USING HINT = 'PAYMENT_NOT_AUTHORIZED';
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
    RAISE EXCEPTION 'Haul not found.' USING HINT = 'TRIP_NOT_FOUND';
  END IF;

  IF v_trip.driver_id IS DISTINCT FROM v_driver_id
     OR v_trip.status NOT IN ('Accepted', 'ArrivedAtPickup') THEN
    RAISE EXCEPTION 'Only the assigned driver can abort an Accepted haul.' USING HINT = 'NOT_ASSIGNED';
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

CREATE OR REPLACE FUNCTION public.arrive_trip(p_trip_id text, p_driver_lat double precision, p_driver_lon double precision)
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
    RAISE EXCEPTION 'Valid haul and location information is required.' USING HINT = 'INVALID_ARGUMENTS';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE trip_id = p_trip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Haul not found.' USING HINT = 'TRIP_NOT_FOUND';
  END IF;

  IF v_trip.driver_id IS DISTINCT FROM v_driver_id THEN
    RAISE EXCEPTION 'You are not assigned to this haul.' USING HINT = 'NOT_ASSIGNED';
  END IF;

  IF v_trip.status = 'Accepted' THEN
    v_lat := v_trip.trip_from_lat; v_lon := v_trip.trip_from_lon;
    v_next := 'ArrivedAtPickup'; v_place := 'pickup';
  ELSIF v_trip.status = 'ArrivedAtPickup' THEN
    IF coalesce(v_trip.loaded_photo, '') = '' THEN
      RAISE EXCEPTION 'Take the loaded photo before arriving at drop-off.' USING HINT = 'LOADED_PHOTO_REQUIRED';
    END IF;
    v_lat := v_trip.trip_to_lat; v_lon := v_trip.trip_to_lon;
    v_next := 'ArrivedAtDestination'; v_place := 'destination';
  ELSE
    RAISE EXCEPTION 'This haul is not awaiting an arrival update.' USING HINT = 'NOT_AWAITING_ARRIVAL';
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

CREATE OR REPLACE FUNCTION public.prevent_client_trip_financial_updates()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- Edge Functions using the service-role key are trusted to update these fields.
  -- Ordinary authenticated clients must not be able to mark trips paid or alter fares.
  IF auth.role() IS DISTINCT FROM 'service_role' AND (
    NEW.fare IS DISTINCT FROM OLD.fare
    OR NEW.payout IS DISTINCT FROM OLD.payout
    OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
    OR NEW.stripe_payment_intent_id IS DISTINCT FROM OLD.stripe_payment_intent_id
    OR NEW.stripe_transfer_id IS DISTINCT FROM OLD.stripe_transfer_id
    OR NEW.payment_authorized_at IS DISTINCT FROM OLD.payment_authorized_at
    OR NEW.payment_captured_at IS DISTINCT FROM OLD.payment_captured_at
    OR NEW.payment_refunded_at IS DISTINCT FROM OLD.payment_refunded_at
  ) THEN
    RAISE EXCEPTION 'Haul financial fields can only be changed by the payment service.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;
