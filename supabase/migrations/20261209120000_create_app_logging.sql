-- ============================================================
-- Laster production logging
-- ============================================================

-- 1. Central log table.
CREATE TABLE public.app_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "timestamp" timestamptz NOT NULL DEFAULT now(),
  app_version text NOT NULL,
  app text NOT NULL CHECK (app IN ('Customer', 'Driver')),
  level text NOT NULL CHECK (level IN ('info', 'warning', 'error')),
  "function" text NOT NULL
);

CREATE INDEX app_logs_timestamp_idx
ON public.app_logs ("timestamp" DESC, id DESC);

ALTER TABLE public.app_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read app logs"
ON public.app_logs
FOR SELECT
TO authenticated
USING (public.is_admin());

REVOKE ALL ON public.app_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.app_logs TO authenticated;


-- 2. Persistent logging setting.
CREATE TABLE public.app_logging_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  enabled boolean NOT NULL DEFAULT false
);

INSERT INTO public.app_logging_settings (id, enabled)
VALUES (true, false);

ALTER TABLE public.app_logging_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read logging settings"
ON public.app_logging_settings
FOR SELECT
TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins can update logging settings"
ON public.app_logging_settings
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

REVOKE ALL ON public.app_logging_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.app_logging_settings TO authenticated;
GRANT UPDATE (enabled) ON public.app_logging_settings TO authenticated;


-- 3. Single entry point for Customer and Driver log submissions.
-- Logging is disabled by default.
-- A transaction-level advisory lock serializes writes so the
-- 1,000-row retention limit is maintained across both apps.

CREATE OR REPLACE FUNCTION public.write_app_log(
  p_app_version text,
  p_app text,
  p_level text,
  p_function text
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
  THEN
    RAISE EXCEPTION 'INVALID_LOG_ENTRY';
  END IF;

  PERFORM pg_advisory_xact_lock(20261209, 1);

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
    "function"
  )
  VALUES (
    p_app_version,
    p_app,
    p_level,
    p_function
  );

  DELETE FROM public.app_logs
  WHERE id NOT IN (
    SELECT id
    FROM public.app_logs
    ORDER BY id DESC
    LIMIT 1000
  );
END;
$$;

REVOKE ALL ON FUNCTION public.write_app_log(text, text, text, text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.write_app_log(text, text, text, text)
TO anon, authenticated;
