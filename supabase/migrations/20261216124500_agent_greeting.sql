ALTER TABLE public.ai_agent_settings
  ADD COLUMN greeting jsonb NOT NULL DEFAULT '{"enabled":true,"message":"Hi! Thanks for reaching out. How can I help you today?"}'::jsonb
  CHECK (pg_column_size(greeting) < 5000);
