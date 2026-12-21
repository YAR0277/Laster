-- Edge functions were merged into one "api" function (see functions/api/index.ts).
-- 1. The completed-haul transfer now calls api?action=transfer_haul.
-- 2. Photos are kept for protection: item photos are no longer deleted
--    when a haul is completed or aborted. The cleanup function stays,
--    unused, for a later retention job.

CREATE OR REPLACE FUNCTION public.enqueue_trip_transfer()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'net', 'vault', 'pg_temp'
AS $function$
DECLARE
  v_transfer_status text;
  v_project_url text;
  v_publishable_key text;
  v_transfer_secret text;
  v_request_id bigint;
BEGIN
  IF NEW.status <> 'Completed'
     OR NEW.payment_status <> 'captured'
     OR (
       OLD.status IS NOT DISTINCT FROM NEW.status
       AND OLD.payment_status IS NOT DISTINCT FROM NEW.payment_status
     )
  THEN
    RETURN NEW;
  END IF;

  BEGIN
    IF NEW.driver_id IS NULL OR NEW.payout IS NULL OR NEW.payout <= 0 THEN
      RAISE WARNING
        'Transfer not enqueued for trip %: missing driver or positive payout',
        NEW.trip_id;
      RETURN NEW;
    END IF;

    INSERT INTO public.transfers (
      trip_id, driver_id, transfer_amount, transfer_status
    )
    VALUES (
      NEW.trip_id, NEW.driver_id, NEW.payout, 'pending'
    )
    ON CONFLICT (trip_id) DO NOTHING;

  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING
      'Could not create transfer ledger row for trip %: %',
      NEW.trip_id, SQLERRM;
    RETURN NEW;
  END;

  SELECT t.transfer_status
  INTO v_transfer_status
  FROM public.transfers AS t
  WHERE t.trip_id = NEW.trip_id;

  IF v_transfer_status IS DISTINCT FROM 'pending' THEN
    RETURN NEW;
  END IF;

  BEGIN
    SELECT decrypted_secret INTO v_project_url
    FROM vault.decrypted_secrets
    WHERE name = 'laster_project_url';

    SELECT decrypted_secret INTO v_publishable_key
    FROM vault.decrypted_secrets
    WHERE name = 'laster_publishable_key';

    SELECT decrypted_secret INTO v_transfer_secret
    FROM vault.decrypted_secrets
    WHERE name = 'transfer_trip_secret';

    IF v_project_url IS NULL
       OR v_publishable_key IS NULL
       OR v_transfer_secret IS NULL
    THEN
      RAISE EXCEPTION 'One or more transfer credentials are missing from Vault';
    END IF;

    SELECT net.http_post(
      url := rtrim(v_project_url, '/') || '/functions/v1/api?action=transfer_haul',
      body := jsonb_build_object('tripID', NEW.trip_id),
      params := '{}'::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', v_publishable_key,
        'x-transfer-trip-secret', v_transfer_secret
      ),
      timeout_milliseconds := 15000
    )
    INTO v_request_id;

    RAISE LOG
      'Queued transfer request for trip %, pg_net request ID %',
      NEW.trip_id, v_request_id;

  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING
      'Could not queue transfer request for trip %: %',
      NEW.trip_id, SQLERRM;
  END;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS cleanup_cargo_photo_on_trip_end ON public.trips;
