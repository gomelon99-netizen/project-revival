-- Hourly follow-up sweep for the AI agent. Supabase has no scheduler of its own that can reach
-- the app, so pg_cron + pg_net call POST /api/public/cron/follow-ups with the shared secret.
-- The app URL and the secret live in Supabase Vault (secrets `relay_app_url`, `relay_cron_secret`)
-- so they are not in this file. The same secret must be saved as CRON_SECRET in the app's hosting
-- secrets, otherwise the route answers 503 and nothing is sent.
-- Until both vault secrets exist the job runs and does nothing.

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.trigger_follow_up_sweep()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_url text;
  v_secret text;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'relay_app_url' LIMIT 1;
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'relay_cron_secret' LIMIT 1;
  IF v_url IS NULL OR v_secret IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN net.http_post(
    url := rtrim(v_url, '/') || '/api/public/cron/follow-ups',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.trigger_follow_up_sweep() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trigger_follow_up_sweep() TO service_role, postgres;

SELECT cron.unschedule('relay_follow_up_sweep')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'relay_follow_up_sweep');
SELECT cron.schedule('relay_follow_up_sweep', '15 * * * *', 'SELECT public.trigger_follow_up_sweep();');
