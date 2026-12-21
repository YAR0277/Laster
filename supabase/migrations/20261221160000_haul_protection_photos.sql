-- Photos for protection: besides the customer's item photo (cargo_photo),
-- the driver photographs the item loaded at pickup and delivered at drop-off.
-- Photos are public URLs in the cargo-photos bucket, like cargo_photo.

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS loaded_photo text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS delivered_photo text NOT NULL DEFAULT '';

-- The assigned driver saves a photo:
--   'loaded'    while at pickup (ArrivedAtPickup),
--   'delivered' at drop-off (ArrivedAtDestination) or right after completion.
CREATE OR REPLACE FUNCTION public.driver_set_haul_photo(p_trip_id text, p_kind text, p_url text)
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

  IF p_kind NOT IN ('loaded', 'delivered')
     OR p_url IS NULL
     OR p_url NOT LIKE 'https://%/storage/v1/object/public/cargo-photos/%' THEN
    RAISE EXCEPTION 'A valid photo is required.' USING HINT = 'INVALID_ARGUMENTS';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE trip_id = p_trip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Haul not found.' USING HINT = 'TRIP_NOT_FOUND';
  END IF;

  IF v_trip.driver_id IS DISTINCT FROM v_driver_id THEN
    RAISE EXCEPTION 'You are not assigned to this haul.' USING HINT = 'NOT_ASSIGNED';
  END IF;

  IF p_kind = 'loaded' THEN
    IF v_trip.status <> 'ArrivedAtPickup' THEN
      RAISE EXCEPTION 'The loaded photo is taken at pickup.' USING HINT = 'WRONG_STATUS';
    END IF;
    UPDATE public.trips SET loaded_photo = p_url WHERE trip_id = p_trip_id;
  ELSE
    IF v_trip.status NOT IN ('ArrivedAtDestination', 'Completed') THEN
      RAISE EXCEPTION 'The delivered photo is taken at drop-off.' USING HINT = 'WRONG_STATUS';
    END IF;
    UPDATE public.trips SET delivered_photo = p_url WHERE trip_id = p_trip_id;
  END IF;

  RETURN jsonb_build_object('trip_id', p_trip_id, 'kind', p_kind);
END;
$function$;

REVOKE ALL ON FUNCTION public.driver_set_haul_photo(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.driver_set_haul_photo(text, text, text) TO authenticated;

-- Arriving at drop-off now needs the loaded photo.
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
    IF coalesce(v_trip.loaded_photo, '') = '' THEN
      RAISE EXCEPTION 'Take the loaded photo before arriving at drop-off.' USING HINT = 'LOADED_PHOTO_REQUIRED';
    END IF;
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
