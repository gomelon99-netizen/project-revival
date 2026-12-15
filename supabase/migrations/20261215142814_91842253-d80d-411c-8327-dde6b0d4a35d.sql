CREATE TABLE public.whatsapp_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  phone_number text,
  connection_status text NOT NULL DEFAULT 'not_connected',
  status_detail text,
  last_connected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.whatsapp_sessions TO authenticated;
GRANT ALL ON public.whatsapp_sessions TO service_role;
ALTER TABLE public.whatsapp_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own session" ON public.whatsapp_sessions
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_id uuid NOT NULL REFERENCES public.whatsapp_sessions(id) ON DELETE CASCADE,
  whatsapp_jid text NOT NULL,
  contact_name text,
  profile_picture_url text,
  last_message text,
  last_message_at timestamptz,
  unread_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, whatsapp_jid)
);
CREATE INDEX conversations_user_recent_idx ON public.conversations (user_id, last_message_at DESC NULLS LAST);
CREATE INDEX conversations_session_id_idx ON public.conversations (session_id);
GRANT SELECT ON public.conversations TO authenticated;
GRANT UPDATE (unread_count) ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own conversations" ON public.conversations
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users mark their own conversations read" ON public.conversations
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  whatsapp_message_id text NOT NULL,
  sender_jid text,
  message_type text NOT NULL DEFAULT 'text',
  message_content text NOT NULL DEFAULT '',
  direction text NOT NULL CHECK (direction IN ('incoming', 'outgoing')),
  delivery_status text NOT NULL DEFAULT 'sent',
  sent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, whatsapp_message_id)
);
CREATE INDEX messages_conversation_sent_idx ON public.messages (conversation_id, sent_at DESC);
CREATE INDEX messages_user_wa_id_idx ON public.messages (user_id, whatsapp_message_id);
GRANT SELECT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own messages" ON public.messages
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- Saves a batch of messages once each, creating conversations as needed and
-- refreshing each conversation's preview and unread count.
CREATE FUNCTION public.ingest_whatsapp_messages(p_user_id uuid, p_messages jsonb, p_count_unread boolean)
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
      last_message_at = greatest(c.last_message_at, latest.sent_at)
    FROM agg JOIN latest USING (conversation_id)
    WHERE c.id = agg.conversation_id
    RETURNING agg.total
  )
  SELECT coalesce(sum(total), 0)::integer INTO v_inserted FROM upd;

  RETURN v_inserted;
END;
$$;

-- Moves delivery status forward only (sent -> delivered -> read), never back.
CREATE FUNCTION public.apply_whatsapp_statuses(p_user_id uuid, p_updates jsonb)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  WITH ranks(status, rank) AS (
    VALUES ('failed', 0), ('pending', 1), ('sent', 2), ('delivered', 3), ('read', 4)
  ),
  upd AS (
    UPDATE public.messages msg SET delivery_status = u.status
    FROM (SELECT x->>'id' AS id, x->>'status' AS status FROM jsonb_array_elements(p_updates) x) u
    JOIN ranks nr ON nr.status = u.status
    WHERE msg.user_id = p_user_id
      AND msg.whatsapp_message_id = u.id
      AND nr.rank > coalesce((SELECT r.rank FROM ranks r WHERE r.status = msg.delivery_status), -1)
    RETURNING 1
  )
  SELECT count(*)::integer INTO v_count FROM upd;
  RETURN v_count;
END;
$$;

-- Saves contact names and pictures so chats show a name as soon as they appear.
CREATE FUNCTION public.apply_whatsapp_contacts(p_user_id uuid, p_contacts jsonb)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_session_id uuid;
  v_count integer := 0;
BEGIN
  SELECT id INTO v_session_id FROM public.whatsapp_sessions WHERE user_id = p_user_id;
  IF v_session_id IS NULL THEN
    RETURN 0;
  END IF;

  WITH up AS (
    INSERT INTO public.conversations (user_id, session_id, whatsapp_jid, contact_name, profile_picture_url)
    SELECT DISTINCT ON (x->>'jid') p_user_id, v_session_id, x->>'jid', nullif(x->>'name', ''), nullif(x->>'profilePictureUrl', '')
    FROM jsonb_array_elements(p_contacts) x
    ORDER BY x->>'jid'
    ON CONFLICT (user_id, whatsapp_jid) DO UPDATE SET
      contact_name = coalesce(excluded.contact_name, public.conversations.contact_name),
      profile_picture_url = coalesce(excluded.profile_picture_url, public.conversations.profile_picture_url)
    RETURNING 1
  )
  SELECT count(*)::integer INTO v_count FROM up;
  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ingest_whatsapp_messages(uuid, jsonb, boolean) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_whatsapp_statuses(uuid, jsonb) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_whatsapp_contacts(uuid, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_whatsapp_messages(uuid, jsonb, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_whatsapp_statuses(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_whatsapp_contacts(uuid, jsonb) TO service_role;