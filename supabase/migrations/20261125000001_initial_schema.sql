-- Crow-Link Supabase Database Baseline
-- PostgreSQL / Supabase
-- IMPORTANT:
-- 1. Review with a security engineer and compliance counsel before production.
-- 2. Financial mutations must occur only through trusted server-side functions.
-- 3. Do not expose ledger, balance, escrow, provider secrets, or admin tables to clients.

create extension if not exists pgcrypto;
create extension if not exists citext;

create type public.account_status as enum ('ACTIVE','PENDING_REVIEW','BLOCKED','BANNED','CLOSED');
create type public.admin_role as enum ('SUPER_ADMIN','SUPPORT_ADMIN');
create type public.kyc_status as enum ('NOT_STARTED','PENDING','VERIFIED','REJECTED','EXPIRED');
create type public.trade_side as enum ('BUY','SELL');
create type public.ad_status as enum ('ONLINE','OFFLINE','CLOSED','SUSPENDED');
create type public.order_status as enum (
  'CREATED','FUNDS_LOCKED','AWAITING_PAYMENT','PAYMENT_CLAIMED',
  'SELLER_CONFIRMATION_PENDING','DISPUTED','SETTLEMENT_PENDING',
  'COMPLETED','CANCELLED','EXPIRED','REFUNDED','FAILED'
);
create type public.payment_method_type as enum ('UPI','IMPS');
create type public.ledger_direction as enum ('DEBIT','CREDIT');
create type public.ledger_entry_status as enum ('POSTED','REVERSED');
create type public.operation_status as enum (
  'REQUESTED','SCREENING','APPROVED','SUBMITTED','CONFIRMING',
  'CONFIRMED','FAILED','REJECTED','CANCELLED','REVERSED','MANUAL_REVIEW'
);
create type public.dispute_status as enum ('OPEN','UNDER_REVIEW','RESOLVED','ESCALATED','CLOSED');
create type public.risk_status as enum ('CLEAR','REVIEW','BLOCKED');
create type public.audit_action as enum (
  'CREATE','UPDATE','DELETE','LOGIN','LOGOUT','BAN','BLOCK','RESTORE',
  'FORCE_LOGOUT','BALANCE_ADJUSTMENT','FEE_CHANGE','CONFIG_CHANGE',
  'DISPUTE_RESOLUTION','WITHDRAWAL_APPROVAL','FEE_WITHDRAWAL'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  wallet_name citext unique not null,
  display_name text,
  account_status public.account_status not null default 'ACTIVE',
  kyc_status public.kyc_status not null default 'NOT_STARTED',
  daily_volume_usd numeric(30,8) not null default 0 check (daily_volume_usd >= 0),
  daily_volume_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_memberships (
  user_id uuid primary key references public.profiles(id) on delete restrict,
  role public.admin_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferred_currency text not null default 'INR',
  language_code text not null default 'en',
  theme text not null default 'light',
  notifications_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  symbol text unique not null check (symbol in ('USDT','USDC')),
  name text not null,
  decimals smallint not null check (decimals between 0 and 18),
  is_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.networks (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  chain_family text not null,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.asset_networks (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete restrict,
  network_id uuid not null references public.networks(id) on delete restrict,
  token_contract_address text,
  token_standard text,
  is_deposit_enabled boolean not null default false,
  is_withdrawal_enabled boolean not null default false,
  min_deposit numeric(30,8),
  min_withdrawal numeric(30,8),
  confirmations_required integer not null default 1 check (confirmations_required > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(asset_id, network_id)
);

create table public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  provider_name text not null,
  provider_wallet_ref text not null,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  unique(provider_name, provider_wallet_ref)
);

create table public.wallet_addresses (
  id uuid primary key default gen_random_uuid(),
  wallet_account_id uuid not null references public.wallet_accounts(id) on delete restrict,
  asset_network_id uuid not null references public.asset_networks(id) on delete restrict,
  address text not null,
  address_type text not null default 'DEPOSIT',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(wallet_account_id, asset_network_id, address)
);

create table public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  account_code text unique not null,
  owner_user_id uuid references public.profiles(id) on delete restrict,
  asset_id uuid not null references public.assets(id) on delete restrict,
  account_type text not null check (
    account_type in ('USER_AVAILABLE','USER_LOCKED','ESCROW','FEE_REVENUE',
                     'PROVIDER_SETTLEMENT','SUSPENSE','ADJUSTMENT')
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.ledger_journals (
  id uuid primary key default gen_random_uuid(),
  reference_type text not null,
  reference_id uuid,
  idempotency_key text unique,
  description text not null,
  status public.ledger_entry_status not null default 'POSTED',
  created_by uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.ledger_journals(id) on delete restrict,
  ledger_account_id uuid not null references public.ledger_accounts(id) on delete restrict,
  direction public.ledger_direction not null,
  amount numeric(30,8) not null check (amount > 0),
  asset_id uuid not null references public.assets(id) on delete restrict,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.balances (
  user_id uuid not null references public.profiles(id) on delete restrict,
  asset_id uuid not null references public.assets(id) on delete restrict,
  available numeric(30,8) not null default 0 check (available >= 0),
  locked numeric(30,8) not null default 0 check (locked >= 0),
  pending numeric(30,8) not null default 0 check (pending >= 0),
  updated_at timestamptz not null default now(),
  primary key(user_id, asset_id)
);

create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  method_type public.payment_method_type not null,
  label text not null,
  account_holder_name text not null,
  upi_id text,
  bank_name text,
  account_number_token text,
  ifsc_code text,
  is_verified boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (method_type = 'UPI' and upi_id is not null)
    or
    (method_type = 'IMPS' and account_number_token is not null and ifsc_code is not null)
  )
);

create table public.ads (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references public.profiles(id) on delete restrict,
  side public.trade_side not null,
  asset_id uuid not null references public.assets(id) on delete restrict,
  fiat_code text not null default 'INR' check (fiat_code = 'INR'),
  price_inr numeric(30,8) not null check (price_inr > 0),
  total_quantity numeric(30,8) not null check (total_quantity > 0),
  remaining_quantity numeric(30,8) not null check (remaining_quantity >= 0),
  min_fiat numeric(30,8) not null check (min_fiat > 0),
  max_fiat numeric(30,8) not null check (max_fiat >= min_fiat),
  terms text,
  payment_window_min integer not null check (payment_window_min between 5 and 120),
  status public.ad_status not null default 'OFFLINE',
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (remaining_quantity <= total_quantity)
);

create table public.ad_payment_methods (
  ad_id uuid not null references public.ads(id) on delete cascade,
  payment_method_id uuid not null references public.payment_methods(id) on delete restrict,
  primary key(ad_id, payment_method_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  ad_id uuid not null references public.ads(id) on delete restrict,
  asset_id uuid not null references public.assets(id) on delete restrict,
  fiat_code text not null default 'INR' check (fiat_code = 'INR'),
  quantity numeric(30,8) not null check (quantity > 0),
  price_inr numeric(30,8) not null check (price_inr > 0),
  gross_fiat_amount numeric(30,8) not null check (gross_fiat_amount > 0),
  buyer_fee numeric(30,8) not null default 0 check (buyer_fee >= 0),
  seller_fee numeric(30,8) not null default 0 check (seller_fee >= 0),
  fee_snapshot jsonb not null default '{}'::jsonb,
  payment_method_id uuid references public.payment_methods(id) on delete restrict,
  payment_deadline timestamptz,
  payment_claimed_at timestamptz,
  seller_confirmed_at timestamptz,
  completed_at timestamptz,
  status public.order_status not null default 'CREATED',
  risk_status public.risk_status not null default 'CLEAR',
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> seller_id)
);

create table public.escrow_locks (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  asset_id uuid not null references public.assets(id) on delete restrict,
  quantity numeric(30,8) not null check (quantity > 0),
  status text not null check (status in ('LOCKED','RELEASED','UNLOCKED','DISPUTED')),
  locked_at timestamptz not null default now(),
  released_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  actor_user_id uuid references public.profiles(id) on delete restrict,
  event_type text not null,
  from_status public.order_status,
  to_status public.order_status,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete restrict,
  opened_by uuid not null references public.profiles(id) on delete restrict,
  status public.dispute_status not null default 'OPEN',
  category text not null,
  description text not null,
  assigned_admin uuid references public.profiles(id) on delete restrict,
  resolution_code text,
  resolution_reason text,
  resolved_by uuid references public.profiles(id) on delete restrict,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  asset_network_id uuid not null references public.asset_networks(id) on delete restrict,
  provider_reference text,
  tx_hash text,
  amount numeric(30,8) not null check (amount > 0),
  status public.operation_status not null default 'REQUESTED',
  confirmations integer not null default 0,
  observed_at timestamptz,
  credited_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(provider_reference)
);

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  asset_network_id uuid not null references public.asset_networks(id) on delete restrict,
  destination_address text not null,
  amount numeric(30,8) not null check (amount > 0),
  network_fee numeric(30,8) not null default 0 check (network_fee >= 0),
  platform_fee numeric(30,8) not null default 0 check (platform_fee >= 0),
  status public.operation_status not null default 'REQUESTED',
  provider_reference text,
  tx_hash text,
  risk_status public.risk_status not null default 'REVIEW',
  idempotency_key text unique not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.fee_configs (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete restrict,
  network_id uuid references public.networks(id) on delete restrict,
  buyer_fee_bps integer not null default 50 check (buyer_fee_bps >= 0),
  seller_fee_bps integer not null default 50 check (seller_fee_bps >= 0),
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.fee_destinations (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete restrict,
  network_id uuid not null references public.networks(id) on delete restrict,
  owner_wallet_address text not null,
  status text not null default 'PENDING_VERIFICATION',
  cooldown_until timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(asset_id, network_id)
);

create table public.risk_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  withdrawal_id uuid references public.withdrawals(id) on delete restrict,
  risk_code text not null,
  risk_status public.risk_status not null,
  score numeric(12,4),
  reason text,
  reviewed_by uuid references public.profiles(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles(id) on delete restrict,
  action public.audit_action not null,
  target_type text not null,
  target_id uuid,
  reason text,
  before_state jsonb,
  after_state jsonb,
  correlation_id text,
  ip_hash text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default now()
);

create table public.reconciliation_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'RUNNING',
  total_exceptions integer not null default 0,
  report jsonb not null default '{}'::jsonb
);

create index idx_ads_marketplace on public.ads(asset_id, fiat_code, side, status);
create index idx_orders_user_status on public.orders(buyer_id, status);
create index idx_orders_seller_status on public.orders(seller_id, status);
create index idx_orders_created_at on public.orders(created_at desc);
create index idx_order_events_order on public.order_events(order_id, created_at);
create index idx_deposits_user_status on public.deposits(user_id, status);
create index idx_withdrawals_user_status on public.withdrawals(user_id, status);
create index idx_audit_logs_target on public.audit_logs(target_type, target_id);
create index idx_notifications_user on public.notifications(user_id, created_at desc);

-- Seed catalog. Verify contract addresses and provider support before enabling.
insert into public.assets(symbol, name, decimals, is_enabled)
values ('USDT','Tether USD',6,false), ('USDC','USD Coin',6,false)
on conflict (symbol) do nothing;

insert into public.networks(code, name, chain_family, is_enabled)
values
 ('TRON','TRON','TRON',false),
 ('BSC','BNB Smart Chain','EVM',false),
 ('POLYGON','Polygon','EVM',false)
on conflict (code) do nothing;

-- RLS baseline: default deny. Add narrowly scoped policies only after review.
alter table public.profiles enable row level security;
alter table public.admin_memberships enable row level security;
alter table public.user_settings enable row level security;
alter table public.assets enable row level security;
alter table public.networks enable row level security;
alter table public.asset_networks enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_addresses enable row level security;
alter table public.ledger_accounts enable row level security;
alter table public.ledger_journals enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.balances enable row level security;
alter table public.payment_methods enable row level security;
alter table public.ads enable row level security;
alter table public.ad_payment_methods enable row level security;
alter table public.orders enable row level security;
alter table public.escrow_locks enable row level security;
alter table public.order_events enable row level security;
alter table public.disputes enable row level security;
alter table public.deposits enable row level security;
alter table public.withdrawals enable row level security;
alter table public.fee_configs enable row level security;
alter table public.fee_destinations enable row level security;
alter table public.risk_events enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.system_settings enable row level security;
alter table public.reconciliation_runs enable row level security;

-- Example safe read policies. Financial write policies should be implemented
-- through server-side RPC/Edge Functions, not broad client policies.
create policy "users can read own profile"
on public.profiles for select
using (auth.uid() = id);

create policy "users can update limited own profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "users can manage own settings"
on public.user_settings for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "users can read active marketplace ads"
on public.ads for select
using (status = 'ONLINE');

create policy "users can manage own payment methods"
on public.payment_methods for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "users can read own notifications"
on public.notifications for select
using (auth.uid() = user_id);

create policy "users can mark own notifications read"
on public.notifications for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Do not add client policies for balances, ledger, escrow, fee destinations,
-- audit logs, risk events, or admin configuration without a formal review.
