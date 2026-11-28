-- Phase 10: Admin Console RPCs, Permission Matrix (SUPER_ADMIN vs SUPPORT_ADMIN), and Audit Logging

-- 1. Dashboard metrics (SUPPORT_ADMIN or SUPER_ADMIN).
create or replace function public.admin_get_dashboard_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id) then
    raise exception 'Admin access required';
  end if;

  return jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'open_orders', (select count(*) from public.orders where status in ('CREATED','FUNDS_LOCKED','AWAITING_PAYMENT','PAYMENT_CLAIMED','SELLER_CONFIRMATION_PENDING','SETTLEMENT_PENDING')),
    'open_disputes', (select count(*) from public.disputes where status in ('OPEN','UNDER_REVIEW','ESCALATED')),
    'pending_withdrawals', (select count(*) from public.withdrawals where status in ('REQUESTED','SCREENING','MANUAL_REVIEW'))
  );
end;
$$;

-- 2. Ban user (SUPER_ADMIN + re-auth): kills sessions, offlines ads, moves open orders to DISPUTED (escrow untouched).
create or replace function public.admin_ban_user(
  p_target_user_id uuid,
  p_reason text,
  p_reauth_verified boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_prev_status public.account_status;
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id, 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN permission required';
  end if;
  if not p_reauth_verified then
    raise exception 'Admin re-authentication required for BAN';
  end if;
  if p_reason is null or trim(p_reason) = '' then
    raise exception 'Mandatory reason required';
  end if;

  select account_status into v_prev_status from public.profiles where id = p_target_user_id for update;
  if v_prev_status is null then
    raise exception 'Target user not found';
  end if;

  update public.profiles
  set account_status = 'BANNED', status_reason = trim(p_reason), updated_at = now()
  where id = p_target_user_id;

  update public.user_sessions
  set is_revoked = true, revoked_at = now(), revoked_reason = 'Admin ban: ' || trim(p_reason)
  where user_id = p_target_user_id and is_revoked = false;

  update public.ads
  set status = 'OFFLINE', updated_at = now()
  where owner_user_id = p_target_user_id and status = 'ONLINE';

  update public.orders
  set status = 'DISPUTED', updated_at = now()
  where (buyer_id = p_target_user_id or seller_id = p_target_user_id)
    and status in ('AWAITING_PAYMENT', 'PAYMENT_CLAIMED', 'SELLER_CONFIRMATION_PENDING');

  insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason, before_state, after_state)
  values (
    v_admin_id, 'BAN', 'profiles', p_target_user_id, trim(p_reason),
    jsonb_build_object('account_status', v_prev_status),
    jsonb_build_object('account_status', 'BANNED')
  );
end;
$$;

-- 3. Update fee configuration (SUPER_ADMIN + re-auth).
create or replace function public.admin_update_fee_config(
  p_asset_symbol text,
  p_buyer_fee_bps integer,
  p_seller_fee_bps integer,
  p_reason text,
  p_reauth_verified boolean default false
)
returns public.fee_configs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_asset_id uuid;
  v_row public.fee_configs;
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id, 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN permission required';
  end if;
  if not p_reauth_verified then
    raise exception 'Admin re-authentication required for FEE_CHANGE';
  end if;
  if p_buyer_fee_bps < 0 or p_seller_fee_bps < 0 then
    raise exception 'Fee bps must be non-negative';
  end if;

  select id into v_asset_id from public.assets where symbol = p_asset_symbol;
  if v_asset_id is null then
    raise exception 'Unsupported asset: %', p_asset_symbol;
  end if;

  update public.fee_configs
  set is_active = false, effective_to = now()
  where asset_id = v_asset_id and is_active = true;

  insert into public.fee_configs (asset_id, buyer_fee_bps, seller_fee_bps, is_active, created_by)
  values (v_asset_id, p_buyer_fee_bps, p_seller_fee_bps, true, v_admin_id)
  returning * into v_row;

  insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason, after_state)
  values (
    v_admin_id, 'FEE_CHANGE', 'fee_configs', v_row.id, coalesce(nullif(trim(p_reason), ''), 'Fee update'),
    jsonb_build_object('asset', p_asset_symbol, 'buyer_fee_bps', p_buyer_fee_bps, 'seller_fee_bps', p_seller_fee_bps)
  );

  return v_row;
end;
$$;

-- 4. Configure fee destination owner wallet with 24h cooldown (SUPER_ADMIN + re-auth).
create or replace function public.admin_set_fee_destination(
  p_asset_symbol text,
  p_network_code text,
  p_owner_wallet_address text,
  p_reason text,
  p_reauth_verified boolean default false
)
returns public.fee_destinations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_asset_id uuid;
  v_network_id uuid;
  v_chain_family text;
  v_dest public.fee_destinations;
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id, 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN permission required';
  end if;
  if not p_reauth_verified then
    raise exception 'Admin re-authentication required for fee destination update';
  end if;

  select a.id, n.id, n.chain_family into v_asset_id, v_network_id, v_chain_family
  from public.asset_networks an
  join public.assets a on a.id = an.asset_id
  join public.networks n on n.id = an.network_id
  where a.symbol = p_asset_symbol and n.code = p_network_code;

  if v_asset_id is null then
    raise exception 'Unsupported asset/network pair: % on %', p_asset_symbol, p_network_code;
  end if;

  if not public.is_valid_destination_address(v_chain_family, trim(p_owner_wallet_address)) then
    raise exception 'Invalid owner wallet address for %', p_network_code;
  end if;

  insert into public.fee_destinations (
    asset_id, network_id, owner_wallet_address, status, cooldown_until, created_by
  ) values (
    v_asset_id, v_network_id, trim(p_owner_wallet_address), 'PENDING_VERIFICATION', now() + interval '24 hours', v_admin_id
  )
  on conflict (asset_id, network_id) do update set
    owner_wallet_address = excluded.owner_wallet_address,
    status = 'PENDING_VERIFICATION',
    cooldown_until = now() + interval '24 hours',
    updated_at = now()
  returning * into v_dest;

  insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason, after_state)
  values (
    v_admin_id, 'CONFIG_CHANGE', 'fee_destinations', v_dest.id, coalesce(nullif(trim(p_reason), ''), 'Updated fee destination'),
    jsonb_build_object('asset', p_asset_symbol, 'network', p_network_code, 'cooldown_until', v_dest.cooldown_until)
  );

  return v_dest;
end;
$$;

-- 5. System settings (maintenance mode, banner, minimum app version) (SUPER_ADMIN + re-auth).
create or replace function public.admin_update_system_settings(
  p_maintenance_mode boolean,
  p_announcement_banner text,
  p_min_app_version text,
  p_reason text,
  p_reauth_verified boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id, 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN permission required';
  end if;
  if not p_reauth_verified then
    raise exception 'Admin re-authentication required for system settings';
  end if;

  insert into public.system_settings (key, value, updated_by)
  values
    ('maintenance_mode', to_jsonb(p_maintenance_mode), v_admin_id),
    ('announcement_banner', to_jsonb(coalesce(p_announcement_banner, '')), v_admin_id),
    ('min_app_version', to_jsonb(coalesce(nullif(trim(p_min_app_version), ''), '0.1.0')), v_admin_id)
  on conflict (key) do update set
    value = excluded.value,
    updated_by = excluded.updated_by,
    updated_at = now();

  insert into public.audit_logs (actor_user_id, action, target_type, reason, after_state)
  values (
    v_admin_id, 'CONFIG_CHANGE', 'system_settings', coalesce(nullif(trim(p_reason), ''), 'Updated system settings'),
    jsonb_build_object('maintenance_mode', p_maintenance_mode, 'min_app_version', p_min_app_version)
  );
end;
$$;

revoke all on function public.admin_get_dashboard_metrics() from public;
grant execute on function public.admin_get_dashboard_metrics() to authenticated;

revoke all on function public.admin_ban_user(uuid, text, boolean) from public;
grant execute on function public.admin_ban_user(uuid, text, boolean) to authenticated;

revoke all on function public.admin_update_fee_config(text, integer, integer, text, boolean) from public;
grant execute on function public.admin_update_fee_config(text, integer, integer, text, boolean) to authenticated;

revoke all on function public.admin_set_fee_destination(text, text, text, text, boolean) from public;
grant execute on function public.admin_set_fee_destination(text, text, text, text, boolean) to authenticated;

revoke all on function public.admin_update_system_settings(boolean, text, text, text, boolean) from public;
grant execute on function public.admin_update_system_settings(boolean, text, text, text, boolean) to authenticated;
