-- AI agent: one shared engine with three operating policies (autonomous, hybrid, copilot),
-- account-wide agent settings, per-chat handling overrides, permissions and an AI activity log.

-- 1. Account-wide agent settings. Every section is a small jsonb document validated by the app
--    (src/lib/agent/settings.ts) so new fields don't need a migration.
CREATE TABLE public.ai_agent_settings (
  user_id uuid PRIMARY KEY,
  mode text NOT NULL DEFAULT 'hybrid' CHECK (mode IN ('autonomous', 'hybrid', 'copilot')),
  personality jsonb NOT NULL DEFAULT '{"tone":"friendly","custom":"","signature":""}'::jsonb
    CHECK (pg_column_size(personality) < 20000),
  working_hours jsonb NOT NULL DEFAULT '{"enabled":false,"days":[1,2,3,4,5,6],"start":"09:00","end":"18:00","timezone":""}'::jsonb
    CHECK (pg_column_size(working_hours) < 2000),
  knowledge jsonb NOT NULL DEFAULT '{"business":"","products":"","faq":"","policies":""}'::jsonb
    CHECK (pg_column_size(knowledge) < 120000),
  escalation jsonb NOT NULL DEFAULT '{"keywords":"","maxAiReplies":4,"onNegative":true,"onUnsure":true,"afterHours":"hold","holdingMessage":"Thanks for your message! Someone from our team will reply shortly."}'::jsonb
    CHECK (pg_column_size(escalation) < 20000),
  assignment jsonb NOT NULL DEFAULT '{"strategy":"round_robin","members":[]}'::jsonb
    CHECK (pg_column_size(assignment) < 40000),
  assignment_cursor integer NOT NULL DEFAULT 0,
  follow_up jsonb NOT NULL DEFAULT '{"enabled":false,"afterHours":24,"maxFollowUps":1,"instructions":""}'::jsonb
    CHECK (pg_column_size(follow_up) < 20000),
  permissions jsonb NOT NULL DEFAULT '{"answer_questions":"allowed","check_stock":"allowed","generate_quotes":"allowed","create_orders":"allowed","confirm_payments":"verification","issue_refunds":"human_approval","delivery_promises":"verified_only"}'::jsonb
    CHECK (pg_column_size(permissions) < 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ai_agent_settings TO authenticated;
GRANT ALL ON public.ai_agent_settings TO service_role;
ALTER TABLE public.ai_agent_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own agent settings" ON public.ai_agent_settings
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users create their own agent settings" ON public.ai_agent_settings
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update their own agent settings" ON public.ai_agent_settings
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- 2. Per-chat handling. 'default' follows the account mode; everything else overrides it.
--    null ai_instructions = use the account personality instructions for this chat.
ALTER TABLE public.conversations
  ADD COLUMN handling text NOT NULL DEFAULT 'default'
    CONSTRAINT conversations_handling_valid CHECK (handling IN ('default', 'ai', 'ai_assisted', 'human', 'waiting_human', 'resolved')),
  ADD COLUMN ai_instructions text
    CONSTRAINT conversations_ai_instructions_length CHECK (ai_instructions IS NULL OR char_length(ai_instructions) <= 1000),
  ADD COLUMN assigned_to text,
  ADD COLUMN resolved_at timestamptz,
  ADD COLUMN sentiment text
    CONSTRAINT conversations_sentiment_valid CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  ADD COLUMN ai_summary text,
  ADD COLUMN ai_summary_at timestamptz;
GRANT UPDATE (handling, ai_instructions, assigned_to, resolved_at) ON public.conversations TO authenticated;
CREATE INDEX conversations_handling_idx ON public.conversations (user_id, handling, last_message_at DESC NULLS LAST);

-- A message from the contact on a resolved chat opens it again, so the AI and the owner see it.
CREATE OR REPLACE FUNCTION public.ingest_whatsapp_messages(p_user_id uuid, p_messages jsonb, p_count_unread boolean)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_session_id uuid;
  v_inserted integer := 0;
BEGIN
  SELECT id INTO v_session_id FROM public.whatsapp_sessions WHERE user_id = p_user_id;
  IF v_session_id IS NULL THEN
    RETURN 0;
  END IF;

  INSERT INTO public.conversations (user_id, session_id, whatsapp_jid, contact_name)
  SELECT DISTINCT ON (m->>'jid') p_user_id, v_session_id, m->>'jid', nullif(m->>'contactName', '')
  FROM jsonb_array_elements(p_messages) m
  ORDER BY m->>'jid', (nullif(m->>'contactName', '') IS NULL)
  ON CONFLICT (user_id, whatsapp_jid) DO UPDATE
    SET contact_name = coalesce(public.conversations.contact_name, excluded.contact_name);

  WITH ins AS (
    INSERT INTO public.messages (conversation_id, user_id, whatsapp_message_id, sender_jid, message_type, message_content, direction, delivery_status, sent_at)
    SELECT DISTINCT ON (c.id, m->>'id')
      c.id, p_user_id, m->>'id', m->>'senderJid',
      coalesce(m->>'type', 'text'), coalesce(m->>'content', ''),
      CASE WHEN (m->>'fromMe')::boolean THEN 'outgoing' ELSE 'incoming' END,
      coalesce(m->>'status', 'sent'),
      to_timestamp((m->>'timestamp')::double precision)
    FROM jsonb_array_elements(p_messages) m
    JOIN public.conversations c ON c.user_id = p_user_id AND c.whatsapp_jid = m->>'jid'
    ON CONFLICT (conversation_id, whatsapp_message_id) DO NOTHING
    RETURNING conversation_id, direction, message_type, message_content, sent_at
  ),
  agg AS (
    SELECT conversation_id, count(*) FILTER (WHERE direction = 'incoming') AS incoming, count(*) AS total
    FROM ins GROUP BY conversation_id
  ),
  latest AS (
    SELECT DISTINCT ON (conversation_id) conversation_id, message_type, message_content, sent_at
    FROM ins ORDER BY conversation_id, sent_at DESC
  ),
  upd AS (
    UPDATE public.conversations c SET
      unread_count = c.unread_count + CASE WHEN p_count_unread THEN agg.incoming::integer ELSE 0 END,
      last_message = CASE
        WHEN c.last_message_at IS NULL OR latest.sent_at >= c.last_message_at
          THEN CASE WHEN latest.message_content <> '' THEN left(latest.message_content, 200) ELSE '[' || latest.message_type || ']' END
        ELSE c.last_message END,
      last_message_at = greatest(c.last_message_at, latest.sent_at),
      handling = CASE WHEN c.handling = 'resolved' AND agg.incoming > 0 THEN 'default' ELSE c.handling END,
      resolved_at = CASE WHEN c.handling = 'resolved' AND agg.incoming > 0 THEN NULL ELSE c.resolved_at END
    FROM agg JOIN latest USING (conversation_id)
    WHERE c.id = agg.conversation_id
    RETURNING agg.total
  )
  SELECT coalesce(sum(total), 0)::integer INTO v_inserted FROM upd;

  RETURN v_inserted;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ingest_whatsapp_messages(uuid, jsonb, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_whatsapp_messages(uuid, jsonb, boolean) TO service_role;

-- 3. What the AI did, one row per incoming message (plus follow-ups). The partial unique index
--    makes sure a message that arrives twice is handled at most once.
CREATE TABLE public.ai_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  message_id uuid REFERENCES public.messages(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'reply' CHECK (kind IN ('reply', 'follow_up')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'suggested', 'awaiting_approval', 'escalated', 'failed', 'dismissed')),
  mode text NOT NULL DEFAULT 'hybrid' CHECK (mode IN ('autonomous', 'hybrid', 'copilot')),
  reply_text text,
  action text,
  detail text,
  sentiment text CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  whatsapp_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ai_replies_one_per_message ON public.ai_replies (message_id) WHERE kind = 'reply';
CREATE INDEX ai_replies_user_recent_idx ON public.ai_replies (user_id, created_at DESC);
CREATE INDEX ai_replies_conversation_idx ON public.ai_replies (conversation_id, created_at DESC);
CREATE INDEX ai_replies_open_idx ON public.ai_replies (conversation_id)
  WHERE status IN ('suggested', 'awaiting_approval');
GRANT SELECT ON public.ai_replies TO authenticated;
GRANT ALL ON public.ai_replies TO service_role;
ALTER TABLE public.ai_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own AI activity" ON public.ai_replies
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
