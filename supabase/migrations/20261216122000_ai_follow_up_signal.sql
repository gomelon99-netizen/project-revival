-- Durable follow-up promises from AI replies, plus a visible conversation state for owners.
ALTER TABLE public.conversations
  DROP CONSTRAINT conversations_handling_valid;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_handling_valid CHECK (
    handling IN ('default', 'ai', 'ai_assisted', 'human', 'waiting_human', 'follow_up_pending', 'resolved')
  );

ALTER TABLE public.ai_replies
  ADD COLUMN follow_up_required boolean NOT NULL DEFAULT false,
  ADD COLUMN follow_up_at timestamptz,
  ADD COLUMN owner_nudge text;

CREATE INDEX ai_replies_follow_up_due_idx ON public.ai_replies (follow_up_at)
  WHERE follow_up_required = true AND status = 'sent';
