-- Phase 11: Risk Events, KYC Threshold ($1,500 USD/day), FX Rate Snapshots, and Destination Restrictions

-- 1. FX rate snapshots for auditable USD-equivalent volume calculations.
create table if not exists public.fx_rate_snapshots (
  id uuid primary key default gen_random_uuid(),
  pair text not null,
  rate numeric(30,8) not null check (rate > 0),
  source text not null,
  calculated_at timestamptz not null default now()
);

alter table public.fx_rate_snapshots enable row level security;

-- 2. Blocked destination addresses (default-deny RLS).
create table if not exists public.restricted_destinations (
  id uuid primary key default gen_random_uuid(),
  network_code text not null,
  address text not null,
  reason text not null,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(network_code, address)
);

alter table public.restricted_destinations enable row level security;

-- 3. Server-side KYC & Risk Gate ($1,500 USD equivalent daily volume trigger).
create or replace function public.evaluate_kyc_and_risk_gate(
  p_user_id uuid,
  p_usd_equivalent numeric(30,8),
  p_rate_source text,
  p_destination_address text default null,
  p_network_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_today date := (now() at time zone 'utc')::date;
  v_effective_daily numeric(30,8);
  v_projected_daily numeric(30,8);
begin
  select * into v_profile from public.profiles where id = p_user_id for update;
  if v_profile.id is null then
    raise exception 'Profile not found';
  end if;

  if v_profile.account_status <> 'ACTIVE' then
    raise exception 'Trading restricted: account status is %', v_profile.account_status;
  end if;

  if p_destination_address is not null and p_network_code is not null then
    if exists (
      select 1 from public.restricted_destinations rd
      where rd.network_code = p_network_code
        and lower(rd.address) = lower(trim(p_destination_address))
        and rd.is_active = true
    ) then
      insert into public.risk_events (user_id, risk_code, risk_status, reason)
      values (p_user_id, 'RESTRICTED_DESTINATION', 'BLOCKED', 'Destination address is restricted');
      raise exception 'Destination address is restricted';
    end if;
  end if;

  v_effective_daily := case
    when v_profile.daily_volume_date = v_today then v_profile.daily_volume_usd
    else 0
  end;
  v_projected_daily := v_effective_daily + p_usd_equivalent;

  if v_projected_daily > 1500 and v_profile.kyc_status <> 'VERIFIED' then
    insert into public.risk_events (user_id, risk_code, risk_status, score, reason)
    values (
      p_user_id,
      'KYC_DAILY_THRESHOLD_EXCEEDED',
      'BLOCKED',
      v_projected_daily,
      'Daily volume exceeds $1,500 USD equivalent without verified KYC (source=' || p_rate_source || ')'
    );
    raise exception 'KYC verification required for daily volume above $1,500 USD equivalent';
  end if;

  update public.profiles
  set
    daily_volume_usd = v_projected_daily,
    daily_volume_date = v_today,
    updated_at = now()
  where id = p_user_id;

  return jsonb_build_object(
    'allowed', true,
    'projected_daily_usd', v_projected_daily,
    'rate_source', p_rate_source,
    'calculated_at', now()
  );
end;
$$;

revoke all on function public.evaluate_kyc_and_risk_gate(uuid, numeric, text, text, text) from public;
grant execute on function public.evaluate_kyc_and_risk_gate(uuid, numeric, text, text, text) to service_role;
