-- Admin read access for the redesigned Admin app.
-- Admins cannot read trips or payouts under RLS, so these
-- SECURITY DEFINER functions return them after an is_admin() check,
-- the same pattern as admin_get_drivers().
-- Rows are returned as jsonb so the functions keep working when
-- columns are added to trips.

CREATE OR REPLACE FUNCTION public.admin_get_trips(p_limit integer DEFAULT 500)
RETURNS SETOF jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED';
  END IF;

  RETURN QUERY
  SELECT to_jsonb(t)
  FROM public.trips AS t
  ORDER BY t.requested_at DESC NULLS LAST
  LIMIT greatest(1, least(coalesce(p_limit, 500), 2000));
END;
$function$;


CREATE OR REPLACE FUNCTION public.admin_get_trip(p_trip_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_trip jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED';
  END IF;

  SELECT to_jsonb(t) INTO v_trip
  FROM public.trips AS t
  WHERE t.trip_id = p_trip_id;

  IF v_trip IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'trip', v_trip,
    'transfer', (
      SELECT to_jsonb(tr)
      FROM public.transfers AS tr
      WHERE tr.trip_id = p_trip_id
    )
  );
END;
$function$;


CREATE OR REPLACE FUNCTION public.admin_get_payouts(p_limit integer DEFAULT 500)
RETURNS SETOF jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED';
  END IF;

  RETURN QUERY
  SELECT to_jsonb(p) || jsonb_build_object(
    'driver_name',
    (SELECT d.first_name || ' ' || d.last_name
     FROM public.drivers AS d
     WHERE d.driver_id = p.driver_id)
  )
  FROM public.payouts AS p
  ORDER BY p.created_at DESC
  LIMIT greatest(1, least(coalesce(p_limit, 500), 2000));
END;
$function$;


REVOKE ALL ON FUNCTION public.admin_get_trips(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_get_trip(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_get_payouts(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_trips(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_trip(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_payouts(integer) TO authenticated;
