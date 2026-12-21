-- payment_settings.setting_value is numeric: store the driver share as a number.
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
  SET setting_value = round(v_percent, 2), updated_at = now()
  WHERE setting_key = 'driver_payout_percent';
END;
$function$;
