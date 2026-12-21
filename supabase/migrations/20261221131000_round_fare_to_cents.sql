-- Return fares rounded to cents (trips.fare is in dollars).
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

  RETURN round(round(v_cents) / 100, 2);
END;
$function$;
