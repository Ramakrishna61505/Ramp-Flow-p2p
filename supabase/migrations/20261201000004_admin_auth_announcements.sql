-- Admin access is based on the authenticated database membership and a verified TOTP factor.
create or replace function public.is_active_admin(
  p_user_id uuid,
  p_required_role public.admin_role default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id = auth.uid()
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (
      select 1
      from public.admin_memberships am
      where am.user_id = auth.uid()
        and am.is_active = true
        and (p_required_role is null or am.role = p_required_role)
    );
$$;

revoke all on function public.is_active_admin(uuid, public.admin_role) from public;
grant execute on function public.is_active_admin(uuid, public.admin_role) to authenticated;

create or replace function public.admin_get_my_membership()
returns table(role public.admin_role)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  return query
  select am.role
  from public.admin_memberships am
  where am.user_id = auth.uid()
    and am.is_active = true;

  if not found then
    raise exception 'Admin access is not enabled for this account';
  end if;
end;
$$;

create or replace function public.admin_require_super_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin(auth.uid(), 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN access with verified MFA required';
  end if;
  return true;
end;
$$;

create or replace function public.admin_list_memberships()
returns table(
  user_id uuid,
  email text,
  role public.admin_role,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin(auth.uid(), 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN access with verified MFA required';
  end if;

  return query
  select am.user_id, u.email::text, am.role, am.is_active, am.created_at, am.updated_at
  from public.admin_memberships am
  join auth.users u on u.id = am.user_id
  order by am.created_at;
end;
$$;

create or replace function public.admin_create_support_membership(
  p_user_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin(auth.uid(), 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN access with verified MFA required';
  end if;
  if p_user_id is null or p_user_id = auth.uid() then
    raise exception 'Invalid support account';
  end if;
  if p_reason is null or length(trim(p_reason)) not between 3 and 500 then
    raise exception 'A reason between 3 and 500 characters is required';
  end if;

  insert into public.admin_memberships(user_id, role, is_active)
  values (p_user_id, 'SUPPORT_ADMIN', true);

  insert into public.audit_logs (
    actor_user_id, action, target_type, target_id, reason, after_state
  ) values (
    auth.uid(),
    'CREATE',
    'admin_memberships',
    p_user_id,
    trim(p_reason),
    jsonb_build_object('role', 'SUPPORT_ADMIN', 'is_active', true)
  );
end;
$$;

create or replace function public.admin_manage_membership(
  p_user_id uuid,
  p_role public.admin_role,
  p_is_active boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before public.admin_memberships;
  v_active_super_admins integer;
begin
  if not public.is_active_admin(auth.uid(), 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN access with verified MFA required';
  end if;
  if p_user_id is null or p_user_id = auth.uid() then
    raise exception 'Administrators cannot change their own membership';
  end if;
  if p_reason is null or length(trim(p_reason)) not between 3 and 500 then
    raise exception 'A reason between 3 and 500 characters is required';
  end if;

  lock table public.admin_memberships in share row exclusive mode;

  select * into v_before
  from public.admin_memberships
  where user_id = p_user_id
  for update;
  if not found then
    raise exception 'Admin membership not found';
  end if;

  if v_before.role = 'SUPER_ADMIN'
    and v_before.is_active
    and (p_role <> 'SUPER_ADMIN' or not p_is_active) then
    select count(*) into v_active_super_admins
    from public.admin_memberships
    where role = 'SUPER_ADMIN'
      and is_active
      and user_id <> p_user_id;
    if v_active_super_admins = 0 then
      raise exception 'The last active SUPER_ADMIN cannot be demoted or suspended';
    end if;
  end if;

  update public.admin_memberships
  set role = p_role, is_active = p_is_active, updated_at = now()
  where user_id = p_user_id;

  insert into public.audit_logs (
    actor_user_id, action, target_type, target_id, reason, before_state, after_state
  ) values (
    auth.uid(),
    'UPDATE',
    'admin_memberships',
    p_user_id,
    trim(p_reason),
    jsonb_build_object('role', v_before.role, 'is_active', v_before.is_active),
    jsonb_build_object('role', p_role, 'is_active', p_is_active)
  );
end;
$$;

create or replace function public.admin_list_disputes()
returns table(
  id uuid,
  order_id uuid,
  status public.dispute_status,
  category text,
  description text,
  buyer_name text,
  seller_name text,
  asset_symbol text,
  quantity numeric,
  fiat_amount numeric,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin(auth.uid()) then
    raise exception 'Active admin access with verified MFA required';
  end if;

  return query
  select d.id,
         d.order_id,
         d.status,
         d.category,
         d.description,
         buyer.wallet_name::text,
         seller.wallet_name::text,
         asset.symbol,
         o.quantity,
         o.gross_fiat_amount,
         d.created_at
  from public.disputes d
  join public.orders o on o.id = d.order_id
  join public.profiles buyer on buyer.id = o.buyer_id
  join public.profiles seller on seller.id = o.seller_id
  join public.assets asset on asset.id = o.asset_id
  where d.status in ('OPEN', 'UNDER_REVIEW', 'ESCALATED')
  order by d.created_at
  limit 200;
end;
$$;

create or replace function public.admin_list_dispute_messages(p_dispute_id uuid)
returns table(
  id uuid,
  sender_name text,
  is_internal_note boolean,
  body text,
  evidence_object_path text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin(auth.uid()) then
    raise exception 'Active admin access with verified MFA required';
  end if;
  if not exists (select 1 from public.disputes d where d.id = p_dispute_id) then
    raise exception 'Dispute not found';
  end if;

  return query
  select m.id,
         p.wallet_name::text,
         m.is_internal_note,
         m.body,
         m.evidence_object_path,
         m.created_at
  from public.dispute_messages m
  join public.profiles p on p.id = m.sender_user_id
  where m.dispute_id = p_dispute_id
  order by m.created_at;
end;
$$;

create or replace function public.admin_update_dispute_status(
  p_dispute_id uuid,
  p_status public.dispute_status,
  p_reason text
)
returns public.disputes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_dispute public.disputes;
  v_previous_status public.dispute_status;
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id) then
    raise exception 'Active admin access with verified MFA required';
  end if;
  if p_status not in ('OPEN', 'UNDER_REVIEW', 'ESCALATED') then
    raise exception 'Admins cannot use this operation to settle or close a dispute';
  end if;
  if p_reason is null or length(trim(p_reason)) not between 3 and 500 then
    raise exception 'A reason between 3 and 500 characters is required';
  end if;

  select * into v_dispute
  from public.disputes
  where id = p_dispute_id
  for update;
  if v_dispute.id is null or v_dispute.status in ('RESOLVED', 'CLOSED') then
    raise exception 'Dispute not found or already settled';
  end if;
  v_previous_status := v_dispute.status;

  update public.disputes
  set status = p_status, assigned_admin = v_admin_id, updated_at = now()
  where id = p_dispute_id
  returning * into v_dispute;

  insert into public.audit_logs (
    actor_user_id, action, target_type, target_id, reason, before_state, after_state
  ) values (
    v_admin_id,
    'UPDATE',
    'disputes',
    p_dispute_id,
    trim(p_reason),
    jsonb_build_object('status', v_previous_status),
    jsonb_build_object('status', p_status, 'assigned_admin', v_admin_id)
  );

  return v_dispute;
end;
$$;

create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 3 and 120),
  body text not null check (length(btrim(body)) between 1 and 2000),
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (expires_at is null or expires_at > published_at)
);

create index if not exists idx_admin_announcements_published
  on public.admin_announcements(published_at desc, expires_at);
create index if not exists idx_admin_announcements_author
  on public.admin_announcements(created_by, published_at desc);

alter table public.admin_announcements enable row level security;
revoke all on public.admin_announcements from public, anon, authenticated;
grant select on public.admin_announcements to anon, authenticated;

drop policy if exists "public can read active admin announcements" on public.admin_announcements;
create policy "public can read active admin announcements"
on public.admin_announcements for select
to anon, authenticated
using (
  is_published
  and published_at <= now()
  and (expires_at is null or expires_at > now())
);

create or replace function public.admin_list_announcements()
returns setof public.admin_announcements
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin(auth.uid()) then
    raise exception 'Active admin access with verified MFA required';
  end if;
  return query
  select a.*
  from public.admin_announcements a
  order by a.published_at desc;
end;
$$;

create or replace function public.admin_publish_announcement(
  p_title text,
  p_body text,
  p_expires_at timestamptz default null
)
returns public.admin_announcements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_announcement public.admin_announcements;
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id) then
    raise exception 'Active admin access with verified MFA required';
  end if;
  if p_title is null or length(trim(p_title)) not between 3 and 120 then
    raise exception 'Announcement title must be between 3 and 120 characters';
  end if;
  if p_body is null or length(trim(p_body)) not between 1 and 2000 then
    raise exception 'Announcement body must be between 1 and 2000 characters';
  end if;
  if p_expires_at is not null
    and (p_expires_at <= now() or p_expires_at > now() + interval '90 days') then
    raise exception 'Announcement expiry must be within the next 90 days';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_admin_id::text));
  if exists (
    select 1
    from public.admin_announcements a
    where a.created_by = v_admin_id
      and a.published_at > now() - interval '30 seconds'
  ) then
    raise exception 'Please wait before publishing another announcement';
  end if;

  insert into public.admin_announcements(title, body, expires_at, created_by)
  values (trim(p_title), trim(p_body), p_expires_at, v_admin_id)
  returning * into v_announcement;

  insert into public.audit_logs (
    actor_user_id, action, target_type, target_id, reason, after_state
  ) values (
    v_admin_id,
    'CREATE',
    'admin_announcements',
    v_announcement.id,
    'Published an announcement',
    jsonb_build_object('title', v_announcement.title, 'expires_at', v_announcement.expires_at)
  );

  return v_announcement;
end;
$$;

create or replace function public.list_public_announcements()
returns table(
  id uuid,
  title text,
  body text,
  published_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select a.id, a.title, a.body, a.published_at, a.expires_at
  from public.admin_announcements a
  where a.is_published
    and a.published_at <= now()
    and (a.expires_at is null or a.expires_at > now())
  order by a.published_at desc;
$$;

revoke all on function public.admin_get_my_membership() from public;
grant execute on function public.admin_get_my_membership() to authenticated;
revoke all on function public.admin_require_super_admin() from public;
grant execute on function public.admin_require_super_admin() to authenticated;
revoke all on function public.admin_list_memberships() from public;
grant execute on function public.admin_list_memberships() to authenticated;
revoke all on function public.admin_create_support_membership(uuid, text) from public;
grant execute on function public.admin_create_support_membership(uuid, text) to authenticated;
revoke all on function public.admin_manage_membership(uuid, public.admin_role, boolean, text) from public;
grant execute on function public.admin_manage_membership(uuid, public.admin_role, boolean, text) to authenticated;
revoke all on function public.admin_list_disputes() from public;
grant execute on function public.admin_list_disputes() to authenticated;
revoke all on function public.admin_list_dispute_messages(uuid) from public;
grant execute on function public.admin_list_dispute_messages(uuid) to authenticated;
revoke all on function public.admin_update_dispute_status(uuid, public.dispute_status, text) from public;
grant execute on function public.admin_update_dispute_status(uuid, public.dispute_status, text) to authenticated;
revoke all on function public.admin_list_announcements() from public;
grant execute on function public.admin_list_announcements() to authenticated;
revoke all on function public.admin_publish_announcement(text, text, timestamptz) from public;
grant execute on function public.admin_publish_announcement(text, text, timestamptz) to authenticated;
revoke all on function public.list_public_announcements() from public;
grant execute on function public.list_public_announcements() to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'admin_announcements'
    ) then
      alter publication supabase_realtime add table public.admin_announcements;
    end if;
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'disputes'
    ) then
      alter publication supabase_realtime add table public.disputes;
    end if;
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'dispute_messages'
    ) then
      alter publication supabase_realtime add table public.dispute_messages;
    end if;
  end if;
end;
$$;
