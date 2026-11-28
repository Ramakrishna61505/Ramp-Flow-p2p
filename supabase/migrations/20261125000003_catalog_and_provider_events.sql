-- Phase 4: Asset/Network Catalog Seed, Provider Webhook Events, and Safe Read Policies

-- 1. Seed asset_networks for USDT (TRON, BSC, POLYGON) and USDC (POLYGON only).
-- Deposits and withdrawals remain disabled (false) until contract addresses and
-- custody provider support are verified per ADR-0003.
insert into public.asset_networks (
  asset_id,
  network_id,
  token_standard,
  is_deposit_enabled,
  is_withdrawal_enabled,
  confirmations_required
)
select
  a.id,
  n.id,
  case
    when n.code = 'TRON' then 'TRC20'
    when n.code = 'BSC' then 'BEP20'
    else 'ERC20'
  end,
  false,
  false,
  case
    when n.code = 'TRON' then 19
    when n.code = 'BSC' then 15
    else 30
  end
from public.assets a
join public.networks n
  on (
    (a.symbol = 'USDT' and n.code in ('TRON', 'BSC', 'POLYGON'))
    or
    (a.symbol = 'USDC' and n.code = 'POLYGON')
  )
on conflict (asset_id, network_id) do nothing;

-- 2. Provider webhook event log for persist-before-process idempotency.
-- Default-deny RLS with no client policies (server/service_role only).
create table if not exists public.provider_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_name text not null,
  provider_event_id text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'RECEIVED' check (status in ('RECEIVED', 'PROCESSED', 'FAILED', 'IGNORED')),
  processed_at timestamptz,
  error_message text,
  created_at timestamptz not null default now(),
  unique(provider_name, provider_event_id)
);

alter table public.provider_webhook_events enable row level security;

-- 3. Narrow read-only catalog policies for authenticated users.
drop policy if exists "authenticated users can read assets" on public.assets;
create policy "authenticated users can read assets"
on public.assets for select
using (auth.role() = 'authenticated');

drop policy if exists "authenticated users can read networks" on public.networks;
create policy "authenticated users can read networks"
on public.networks for select
using (auth.role() = 'authenticated');

drop policy if exists "authenticated users can read asset networks" on public.asset_networks;
create policy "authenticated users can read asset networks"
on public.asset_networks for select
using (auth.role() = 'authenticated');

drop policy if exists "users can read own wallet addresses" on public.wallet_addresses;
create policy "users can read own wallet addresses"
on public.wallet_addresses for select
using (
  exists (
    select 1
    from public.wallet_accounts wa
    where wa.id = wallet_addresses.wallet_account_id
      and wa.user_id = auth.uid()
  )
);
