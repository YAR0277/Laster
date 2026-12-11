
-- Add a message column for console-style application logs.
-- Nullable so existing log records remain valid.
ALTER TABLE public.app_logs
ADD COLUMN message text;

-- Add a five-argument overload.
-- The original four-argument function remains unchanged.
CREATE FUNCTION public.write_app_log(
  p_app_version text,
  p_app text,
  p_level text,
  p_function text,
  p_message text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_app_version IS NULL
     OR length(btrim(p_app_version)) = 0
     OR length(p_app_version) > 50
     OR p_app IS NULL
     OR p_app NOT IN ('Customer', 'Driver')
     OR p_level IS NULL
     OR p_level NOT IN ('info', 'warning', 'error')
     OR p_function IS NULL
     OR length(btrim(p_function)) = 0
     OR length(p_function) > 100
     OR p_message IS NULL
     OR length(btrim(p_message)) = 0
     OR length(p_message) > 4000
  THEN
    RAISE EXCEPTION 'INVALID_LOG_ENTRY';
  END IF;

  PERFORM pg_advisory_xact_lock(20261209, 1);

  -- Respect the existing Admin logging switch.
  IF NOT EXISTS (
    SELECT 1
    FROM public.app_logging_settings
    WHERE id = true AND enabled = true
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.app_logs (
    app_version,
    app,
    level,
    "function",
    message
  )
  VALUES (
    p_app_version,
    p_app,
    p_level,
    p_function,
    p_message
  );

  -- Retain the most recent 1,000 log entries.
  DELETE FROM public.app_logs
  WHERE id NOT IN (
    SELECT id
    FROM public.app_logs
    ORDER BY id DESC
    LIMIT 1000
  );
END;
$$;

REVOKE ALL ON FUNCTION public.write_app_log(
  text, text, text, text, text
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.write_app_log(
  text, text, text, text, text
) TO anon, authenticated;
