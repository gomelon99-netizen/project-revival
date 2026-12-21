-- Developer Portal & WhatsApp Messaging API schema
-- Run this script once in your Supabase SQL Editor to enable the full Developer Portal.
-- Idempotent: safe to re-run without dropping existing data.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Optional grouping of keys by external application
CREATE TABLE IF NOT EXISTS public.integration_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS integration_applications_user_idx
  ON public.integration_applications(user_id);

-- 2. Per-account Developer Portal policy settings
CREATE TABLE IF NOT EXISTS public.developer_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  allow_non_expiring_keys boolean NOT NULL DEFAULT true,
  default_rate_limit_per_min integer NOT NULL DEFAULT 60 CHECK (default_rate_limit_per_min BETWEEN 1 AND 600),
  webhook_max_attempts integer NOT NULL DEFAULT 5 CHECK (webhook_max_attempts BETWEEN 1 AND 10),
  require_https_webhooks boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Cryptographically hashed API keys (plaintext is NEVER stored)
CREATE TABLE IF NOT EXISTS public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  application_id uuid REFERENCES public.integration_applications(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  environment text NOT NULL DEFAULT 'live' CHECK (environment IN ('live', 'test')),
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  allowed_session_ids uuid[], -- NULL means all connected numbers owned by user_id
  rate_limit_per_min integer NOT NULL DEFAULT 60 CHECK (rate_limit_per_min BETWEEN 1 AND 600),
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS api_keys_user_idx ON public.api_keys(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS api_keys_hash_idx ON public.api_keys(key_hash);

-- 4. Scoped permissions assigned to each API key
CREATE TABLE IF NOT EXISTS public.api_key_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (api_key_id, scope)
);

CREATE INDEX IF NOT EXISTS api_key_permissions_key_idx ON public.api_key_permissions(api_key_id);

-- 5. Developer webhook endpoints (signing secret stored encrypted with AES-256-GCM)
CREATE TABLE IF NOT EXISTS public.developer_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  url text NOT NULL,
  secret_prefix text NOT NULL,
  secret_encrypted text NOT NULL,
  allowed_session_ids uuid[], -- NULL means all connected numbers owned by user_id
  active boolean NOT NULL DEFAULT true,
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS developer_webhooks_user_idx
  ON public.developer_webhooks(user_id, created_at DESC);

-- 6. Event subscriptions per webhook
CREATE TABLE IF NOT EXISTS public.webhook_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES public.developer_webhooks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (webhook_id, event_type)
);

CREATE INDEX IF NOT EXISTS webhook_subscriptions_lookup_idx
  ON public.webhook_subscriptions(user_id, event_type);

-- 7. Outbound webhook delivery log and retry queue
CREATE TABLE IF NOT EXISTS public.webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  webhook_id uuid NOT NULL REFERENCES public.developer_webhooks(id) ON DELETE CASCADE,
  event_id text NOT NULL,
  event_type text NOT NULL,
  destination_url text NOT NULL,
  payload jsonb NOT NULL,
  http_status integer,
  response_body_preview text,
  response_time_ms integer,
  attempt_number integer NOT NULL DEFAULT 1,
  max_attempts integer NOT NULL DEFAULT 5,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'retrying', 'failed')),
  error_message text,
  next_retry_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (webhook_id, event_id)
);

CREATE INDEX IF NOT EXISTS webhook_deliveries_user_idx
  ON public.webhook_deliveries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS webhook_deliveries_retry_idx
  ON public.webhook_deliveries(status, next_retry_at)
  WHERE status = 'retrying';

-- 8. Sanitized API request logs (never stores secrets, auth headers, or raw message bodies)
CREATE TABLE IF NOT EXISTS public.api_request_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  api_key_id uuid REFERENCES public.api_keys(id) ON DELETE SET NULL,
  api_key_prefix text,
  request_id text NOT NULL,
  method text NOT NULL,
  endpoint text NOT NULL,
  status_code integer NOT NULL,
  response_time_ms integer NOT NULL DEFAULT 0,
  message_id text,
  error_message text,
  request_summary jsonb,
  response_summary jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS api_request_logs_user_idx
  ON public.api_request_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS api_request_logs_key_idx
  ON public.api_request_logs(api_key_id, created_at DESC);

-- 9. Daily aggregated API & webhook usage metrics
CREATE TABLE IF NOT EXISTS public.api_usage_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  api_key_id uuid REFERENCES public.api_keys(id) ON DELETE SET NULL,
  session_id uuid REFERENCES public.whatsapp_sessions(id) ON DELETE SET NULL,
  period_date date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  requests_count integer NOT NULL DEFAULT 0,
  success_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  messages_sent integer NOT NULL DEFAULT 0,
  incoming_events integer NOT NULL DEFAULT 0,
  webhook_deliveries integer NOT NULL DEFAULT 0,
  webhook_failures integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS api_usage_records_uniq_idx
  ON public.api_usage_records (
    user_id,
    period_date,
    COALESCE(api_key_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(session_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

-- 10. Idempotency keys for safe retries of message-sending requests
CREATE TABLE IF NOT EXISTS public.api_idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  endpoint text NOT NULL,
  status_code integer NOT NULL,
  response_body jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS api_idempotency_keys_created_idx
  ON public.api_idempotency_keys(created_at);

-- Enable Row Level Security on every table
ALTER TABLE public.integration_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.developer_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_key_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.developer_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_request_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_usage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_idempotency_keys ENABLE ROW LEVEL SECURITY;

-- Strict tenant-isolation policies (authenticated users can only see their own records;
-- sensitive writes happen through the server role inside authenticated server functions).
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'integration_applications',
    'developer_settings',
    'api_keys',
    'api_key_permissions',
    'developer_webhooks',
    'webhook_subscriptions',
    'webhook_deliveries',
    'api_request_logs',
    'api_usage_records',
    'api_idempotency_keys'
  ]
  LOOP
    EXECUTE format('GRANT ALL ON public.%I TO service_role;', tbl);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_owner_select', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (auth.uid() = user_id);',
      tbl || '_owner_select',
      tbl
    );
  END LOOP;

  -- Table-level read grants for non-secret tables
  FOREACH tbl IN ARRAY ARRAY[
    'integration_applications',
    'developer_settings',
    'api_key_permissions',
    'webhook_subscriptions',
    'webhook_deliveries',
    'api_request_logs',
    'api_usage_records',
    'api_idempotency_keys'
  ]
  LOOP
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated;', tbl);
  END LOOP;
END $$;

-- Column-level SELECT only on tables with secret columns so key_hash and secret_encrypted
-- can never be queried directly from the browser (PostgreSQL cannot subtract columns from
-- a table-level GRANT SELECT).
REVOKE ALL ON public.api_keys FROM authenticated;
GRANT SELECT (
  id,
  user_id,
  application_id,
  name,
  description,
  environment,
  key_prefix,
  status,
  allowed_session_ids,
  rate_limit_per_min,
  expires_at,
  last_used_at,
  revoked_at,
  created_at,
  updated_at
) ON public.api_keys TO authenticated;

REVOKE ALL ON public.developer_webhooks FROM authenticated;
GRANT SELECT (
  id,
  user_id,
  name,
  url,
  secret_prefix,
  allowed_session_ids,
  active,
  max_attempts,
  created_at,
  updated_at
) ON public.developer_webhooks TO authenticated;
