-- Run this script once in your Supabase SQL Editor to enable Workspace Teams,
-- Email Invites (via Resend Edge Function), and Responder Name Attribution.
-- It is idempotent and safe to re-run.

-- 1. User profiles & active workspace selection
create table if not exists public.workspace_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  active_workspace_owner_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Workspace membership (maps teammates to an owner's workspace)
create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_owner_id uuid not null references auth.users (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_owner_id, user_id)
);

create index if not exists idx_workspace_members_user
  on public.workspace_members (user_id, status);
create index if not exists idx_workspace_members_owner
  on public.workspace_members (workspace_owner_id, status);

-- 3. Workspace invitations (raw tokens are never stored — SHA-256 hash only)
create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_owner_id uuid not null references auth.users (id) on delete cascade,
  workspace_name text not null default 'Workspace',
  email text not null,
  invitee_name text not null default '',
  role text not null default 'member' check (role in ('admin', 'member')),
  token_hash text not null unique,
  invited_by_user_id uuid not null references auth.users (id) on delete cascade,
  invited_by_name text not null default 'Workspace Owner',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz not null,
  accepted_by_user_id uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  email_sent_at timestamptz,
  email_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workspace_invites_owner
  on public.workspace_invites (workspace_owner_id, status, created_at desc);
create index if not exists idx_workspace_invites_email
  on public.workspace_invites (lower(email), status);

-- 4. Responder attribution for outgoing messages & approved AI replies
create table if not exists public.message_attributions (
  id uuid primary key default gen_random_uuid(),
  workspace_owner_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  whatsapp_message_id text not null,
  sender_user_id uuid references auth.users (id) on delete set null,
  sender_name text not null,
  source text not null default 'human' check (source in ('human', 'ai_approved', 'ai_auto')),
  created_at timestamptz not null default now(),
  unique (workspace_owner_id, whatsapp_message_id)
);

create index if not exists idx_message_attributions_conv
  on public.message_attributions (conversation_id, created_at desc);

-- 5. Non-recursive SECURITY DEFINER helpers for RLS
create or replace function public.is_workspace_member(target_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    auth.uid() = target_owner_id
    or exists (
      select 1
      from public.workspace_members m
      where m.workspace_owner_id = target_owner_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );
$$;

create or replace function public.is_workspace_admin(target_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    auth.uid() = target_owner_id
    or exists (
      select 1
      from public.workspace_members m
      where m.workspace_owner_id = target_owner_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role in ('owner', 'admin')
    )
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.is_workspace_admin(uuid) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.is_workspace_admin(uuid) to authenticated;

-- 6. Enable RLS on new tables
alter table public.workspace_profiles enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.message_attributions enable row level security;

-- workspace_profiles policies
drop policy if exists workspace_profiles_select_self on public.workspace_profiles;
create policy workspace_profiles_select_self on public.workspace_profiles
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists workspace_profiles_upsert_self on public.workspace_profiles;
create policy workspace_profiles_upsert_self on public.workspace_profiles
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists workspace_profiles_update_self on public.workspace_profiles;
create policy workspace_profiles_update_self on public.workspace_profiles
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- workspace_members policies
drop policy if exists workspace_members_select on public.workspace_members;
create policy workspace_members_select on public.workspace_members
  for select to authenticated
  using (public.is_workspace_member(workspace_owner_id) or auth.uid() = user_id);

drop policy if exists workspace_members_manage on public.workspace_members;
create policy workspace_members_manage on public.workspace_members
  for all to authenticated
  using (public.is_workspace_admin(workspace_owner_id))
  with check (public.is_workspace_admin(workspace_owner_id));

-- workspace_invites policies (admins only — invite acceptance runs server-side with token hash verification)
drop policy if exists workspace_invites_select on public.workspace_invites;
create policy workspace_invites_select on public.workspace_invites
  for select to authenticated
  using (public.is_workspace_admin(workspace_owner_id));

drop policy if exists workspace_invites_manage on public.workspace_invites;
create policy workspace_invites_manage on public.workspace_invites
  for all to authenticated
  using (public.is_workspace_admin(workspace_owner_id))
  with check (public.is_workspace_admin(workspace_owner_id));

-- message_attributions policies
drop policy if exists message_attributions_select on public.message_attributions;
create policy message_attributions_select on public.message_attributions
  for select to authenticated
  using (public.is_workspace_member(workspace_owner_id));

drop policy if exists message_attributions_insert on public.message_attributions;
create policy message_attributions_insert on public.message_attributions
  for insert to authenticated
  with check (public.is_workspace_member(workspace_owner_id));

-- 7. Shared workspace access policies on existing inbox & AI tables
drop policy if exists conversations_team_select on public.conversations;
create policy conversations_team_select on public.conversations
  for select to authenticated
  using (public.is_workspace_member(user_id));

drop policy if exists conversations_team_update on public.conversations;
create policy conversations_team_update on public.conversations
  for update to authenticated
  using (public.is_workspace_member(user_id))
  with check (public.is_workspace_member(user_id));

drop policy if exists messages_team_select on public.messages;
create policy messages_team_select on public.messages
  for select to authenticated
  using (public.is_workspace_member(user_id));

drop policy if exists ai_replies_team_select on public.ai_replies;
create policy ai_replies_team_select on public.ai_replies
  for select to authenticated
  using (public.is_workspace_member(user_id));

drop policy if exists ai_agent_settings_team_select on public.ai_agent_settings;
create policy ai_agent_settings_team_select on public.ai_agent_settings
  for select to authenticated
  using (public.is_workspace_member(user_id));

drop policy if exists whatsapp_sessions_team_select on public.whatsapp_sessions;
create policy whatsapp_sessions_team_select on public.whatsapp_sessions
  for select to authenticated
  using (public.is_workspace_member(user_id));

-- 8. Account deletion queue (7-day grace window + restoration tracking)
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '',
  reason text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'restoration_requested', 'restored', 'completed')),
  restore_token_hash text,
  requested_at timestamptz not null default now(),
  scheduled_for timestamptz not null,
  restoration_requested_at timestamptz,
  restoration_note text not null default '',
  restored_at timestamptz,
  completed_at timestamptz,
  confirmation_email_sent_at timestamptz,
  confirmation_email_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_account_deletion_requests_status
  on public.account_deletion_requests (status, scheduled_for);
create index if not exists idx_account_deletion_requests_email
  on public.account_deletion_requests (lower(email), status);

alter table public.account_deletion_requests enable row level security;

drop policy if exists account_deletion_requests_select_self on public.account_deletion_requests;
create policy account_deletion_requests_select_self on public.account_deletion_requests
  for select to authenticated
  using (auth.uid() = user_id);

-- Grants
grant execute on function public.is_workspace_member(uuid) to authenticated, service_role;
grant execute on function public.is_workspace_admin(uuid) to authenticated, service_role;

revoke all on public.workspace_profiles from anon;
revoke all on public.workspace_members from anon;
revoke all on public.workspace_invites from anon;
revoke all on public.message_attributions from anon;
revoke all on public.account_deletion_requests from anon;

grant all on public.workspace_profiles to service_role;
grant all on public.workspace_members to service_role;
grant all on public.workspace_invites to service_role;
grant all on public.message_attributions to service_role;
grant all on public.account_deletion_requests to service_role;

grant select, insert, update on public.workspace_profiles to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.workspace_invites to authenticated;
grant select, insert, update on public.message_attributions to authenticated;
grant select on public.account_deletion_requests to authenticated;

-- Immediately refresh PostgREST schema cache so the new tables and grants take effect
notify pgrst, 'reload schema';
