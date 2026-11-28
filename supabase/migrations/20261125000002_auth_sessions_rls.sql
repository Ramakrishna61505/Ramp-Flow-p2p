-- Phase 2: Auth, Profile Initialization, Wallet Name Uniqueness, Account Status, Sessions, and RLS Hardening

-- 1. Harden profiles table with wallet_name format constraint, initialization flag, and status reason.
alter table public.profiles
  add column if not exists wallet_name_initialized boolean not null default false,
  add column if not exists status_reason text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_wallet_name_format'
  ) then
    alter table public.profiles
      add constraint profiles_wallet_name_format
      check (wallet_name ~ '^[A-Za-z0-9_]{3,20}$');
  end if;
end $$;

-- Remove broad client UPDATE policy on profiles so clients cannot self-modify
-- account_status, kyc_status, or daily_volume_usd.
drop policy if exists "users can update limited own profile" on public.profiles;

-- 2. User sessions table for session listing and forced logout foundation.
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_label text not null default 'Unknown device',
  platform text not null default 'web' check (platform in ('ios', 'android', 'web', 'admin')),
  ip_hash text,
  is_revoked boolean not null default false,
  revoked_at timestamptz,
  revoked_reason text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_user_sessions_user on public.user_sessions(user_id, is_revoked, created_at desc);

alter table public.user_sessions enable row level security;

create policy "users can read own sessions"
on public.user_sessions for select
using (auth.uid() = user_id);

-- 3. Helper functions for account status checks in RLS and RPCs.
create or replace function public.is_account_not_banned(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user_id
      and p.account_status not in ('BANNED', 'CLOSED')
  );
$$;

create or replace function public.is_account_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user_id
      and p.account_status = 'ACTIVE'
  );
$$;

-- Enforce account status in existing user-scoped RLS policies so banned/closed users
-- cannot access protected workflows at the database layer.
drop policy if exists "users can manage own settings" on public.user_settings;
create policy "users can manage own settings"
on public.user_settings for all
using (auth.uid() = user_id and public.is_account_not_banned(auth.uid()))
with check (auth.uid() = user_id and public.is_account_not_banned(auth.uid()));

drop policy if exists "users can manage own payment methods" on public.payment_methods;
create policy "users can manage own payment methods"
on public.payment_methods for all
using (auth.uid() = user_id and public.is_account_active(auth.uid()))
with check (auth.uid() = user_id and public.is_account_active(auth.uid()));

drop policy if exists "users can read active marketplace ads" on public.ads;
create policy "users can read active marketplace ads"
on public.ads for select
using (status = 'ONLINE' and public.is_account_not_banned(auth.uid()));

drop policy if exists "users can read own notifications" on public.notifications;
create policy "users can read own notifications"
on public.notifications for select
using (auth.uid() = user_id and public.is_account_not_banned(auth.uid()));

drop policy if exists "users can mark own notifications read" on public.notifications;
create policy "users can mark own notifications read"
on public.notifications for update
using (auth.uid() = user_id and public.is_account_not_banned(auth.uid()))
with check (auth.uid() = user_id and public.is_account_not_banned(auth.uid()));

-- 4. Automatic profile + settings initialization on auth.users signup.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_temp_wallet_name text;
begin
  v_temp_wallet_name := 'u_' || substr(replace(new.id::text, '-', ''), 1, 16);

  insert into public.profiles (id, wallet_name, wallet_name_initialized, account_status, kyc_status)
  values (new.id, v_temp_wallet_name, false, 'ACTIVE', 'NOT_STARTED')
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- 5. Server-authoritative RPCs for wallet-name claim and session management.
create or replace function public.claim_wallet_name(
  p_wallet_name text,
  p_display_name text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_name text := trim(coalesce(p_wallet_name, ''));
  v_profile public.profiles;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active(v_user_id) then
    raise exception 'Account is not active';
  end if;

  if v_clean_name !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'Wallet name must be 3-20 characters using letters, numbers, or _';
  end if;

  update public.profiles
  set
    wallet_name = v_clean_name,
    display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
    wallet_name_initialized = true,
    updated_at = now()
  where id = v_user_id
  returning * into v_profile;

  return v_profile;
end;
$$;

create or replace function public.register_user_session(
  p_device_label text default 'Unknown device',
  p_platform text default 'web'
)
returns public.user_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.user_sessions;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_not_banned(v_user_id) then
    raise exception 'Account is banned or closed';
  end if;

  insert into public.user_sessions (user_id, device_label, platform)
  values (v_user_id, coalesce(nullif(trim(p_device_label), ''), 'Unknown device'), p_platform)
  returning * into v_session;

  return v_session;
end;
$$;

create or replace function public.revoke_user_session(
  p_session_id uuid,
  p_reason text default 'User signed out'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.user_sessions
  set
    is_revoked = true,
    revoked_at = now(),
    revoked_reason = p_reason
  where id = p_session_id
    and user_id = v_user_id
    and is_revoked = false;

  insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason)
  values (v_user_id, 'LOGOUT', 'user_sessions', p_session_id, p_reason);
end;
$$;

create or replace function public.force_logout_all_sessions(
  p_reason text default 'User forced logout'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.user_sessions
  set
    is_revoked = true,
    revoked_at = now(),
    revoked_reason = p_reason
  where user_id = v_user_id
    and is_revoked = false;

  get diagnostics v_count = row_count;

  insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason)
  values (v_user_id, 'FORCE_LOGOUT', 'profiles', v_user_id, p_reason);

  return v_count;
end;
$$;

revoke all on function public.claim_wallet_name(text, text) from public;
grant execute on function public.claim_wallet_name(text, text) to authenticated;

revoke all on function public.register_user_session(text, text) from public;
grant execute on function public.register_user_session(text, text) to authenticated;

revoke all on function public.revoke_user_session(uuid, text) from public;
grant execute on function public.revoke_user_session(uuid, text) to authenticated;

revoke all on function public.force_logout_all_sessions(text) from public;
grant execute on function public.force_logout_all_sessions(text) to authenticated;
