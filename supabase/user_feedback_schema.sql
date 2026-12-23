-- Run this script once in your Supabase SQL Editor to enable saving
-- user feedback, bug reports, and feature requests from /feedback.
-- It is idempotent and safe to re-run.

create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_email text not null default '',
  type text not null check (type in ('feedback', 'bug', 'feature', 'other')),
  subject text not null,
  message text not null,
  steps_to_reproduce text,
  area text,
  severity text check (severity is null or severity in ('low', 'medium', 'high', 'critical')),
  rating integer check (rating is null or (rating >= 1 and rating <= 5)),
  client_context jsonb,
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'planned', 'resolved', 'closed')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_feedback_user
  on public.user_feedback (user_id, created_at desc);

create index if not exists idx_user_feedback_status
  on public.user_feedback (status, created_at desc);

create index if not exists idx_user_feedback_type
  on public.user_feedback (type, created_at desc);

-- Keep updated_at current on row changes
create or replace function public.set_user_feedback_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_feedback_updated_at on public.user_feedback;
create trigger trg_user_feedback_updated_at
  before update on public.user_feedback
  for each row
  execute function public.set_user_feedback_updated_at();

-- Row Level Security: users can read and insert only their own submissions.
-- Server functions using the service role key handle admin review and status updates.
alter table public.user_feedback enable row level security;

drop policy if exists "Users can view their own feedback" on public.user_feedback;
create policy "Users can view their own feedback"
  on public.user_feedback
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can submit their own feedback" on public.user_feedback;
create policy "Users can submit their own feedback"
  on public.user_feedback
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own open feedback" on public.user_feedback;
create policy "Users can update their own open feedback"
  on public.user_feedback
  for update
  to authenticated
  using (auth.uid() = user_id and status = 'open')
  with check (auth.uid() = user_id and status = 'open');

revoke all on public.user_feedback from anon;
grant select, insert, update on public.user_feedback to authenticated;
grant all on public.user_feedback to service_role;
