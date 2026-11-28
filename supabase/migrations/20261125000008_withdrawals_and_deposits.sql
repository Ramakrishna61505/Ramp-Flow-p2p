-- Phase 9: Withdrawals, Deposits, Address/Limit Validation, and Webhook Dead-Letter Queue

-- 1. Narrow read-only RLS policies for user deposits and withdrawals (no direct client writes).
drop policy if exists "users can read own deposits" on public.deposits;
create policy "users can read own deposits"
on public.deposits for select
using (auth.uid() = user_id and public.is_account_not_banned(auth.uid()));

drop policy if exists "users can read own withdrawals" on public.withdrawals;
create policy "users can read own withdrawals"
on public.withdrawals for select
using (auth.uid() = user_id and public.is_account_not_banned(auth.uid()));

-- 2. Dead-letter queue for failed webhook / provider submissions (server-only).
create table if not exists public.webhook_dead_letters (
  id uuid primary key default gen_random_uuid(),
  webhook_event_id uuid references public.provider_webhook_events(id) on delete set null,
  operation_type text not null,
  payload jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  last_error text not null,
  next_retry_at timestamptz,
  status text not null default 'RETRYING' check (status in ('RETRYING', 'DEAD_LETTER', 'RESOLVED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.webhook_dead_letters enable row level security;

-- 3. Chain-family address validation helper.
create or replace function public.is_valid_destination_address(
  p_chain_family text,
  p_address text
)
returns boolean
language sql
immutable
as $$
  select case
    when p_chain_family = 'TRON' then p_address ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'
    when p_chain_family = 'EVM' then p_address ~ '^0x[a-fA-F0-9]{40}$'
    else false
  end;
$$;

-- 4. Request withdrawal RPC (idempotent, step-up confirmed, limit-checked, locks available -> locked).
create or replace function public.request_withdrawal(
  p_asset_symbol text,
  p_network_code text,
  p_destination_address text,
  p_amount numeric(30,8),
  p_idempotency_key text,
  p_step_up_confirmed boolean default false
)
returns public.withdrawals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing public.withdrawals;
  v_an_id uuid;
  v_asset_id uuid;
  v_chain_family text;
  v_wd_enabled boolean;
  v_min_wd numeric(30,8);
  v_avail_acct uuid;
  v_locked_acct uuid;
  v_wd public.withdrawals;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not p_step_up_confirmed then
    raise exception 'Step-up confirmation is required for withdrawals';
  end if;

  if not public.is_account_active(v_user_id) then
    raise exception 'Account is not active';
  end if;

  if p_idempotency_key is null or trim(p_idempotency_key) = '' then
    raise exception 'idempotency_key is required';
  end if;

  select * into v_existing
  from public.withdrawals
  where idempotency_key = p_idempotency_key;

  if v_existing.id is not null then
    if v_existing.user_id <> v_user_id then
      raise exception 'Unauthorized idempotency key';
    end if;
    return v_existing;
  end if;

  select an.id, a.id, n.chain_family, (a.is_enabled and n.is_enabled and an.is_withdrawal_enabled), an.min_withdrawal
  into v_an_id, v_asset_id, v_chain_family, v_wd_enabled, v_min_wd
  from public.asset_networks an
  join public.assets a on a.id = an.asset_id
  join public.networks n on n.id = an.network_id
  where a.symbol = p_asset_symbol
    and n.code = p_network_code;

  if v_an_id is null or not v_wd_enabled then
    raise exception 'Withdrawals are disabled or unsupported for % on %', p_asset_symbol, p_network_code;
  end if;

  if not public.is_valid_destination_address(v_chain_family, trim(p_destination_address)) then
    raise exception 'Invalid destination address for % network', p_network_code;
  end if;

  if p_amount <= 0 or (v_min_wd is not null and p_amount < v_min_wd) then
    raise exception 'Withdrawal amount below minimum';
  end if;

  perform public.provision_user_ledger_accounts(v_user_id, v_asset_id);

  select id into v_avail_acct from public.ledger_accounts
  where owner_user_id = v_user_id and asset_id = v_asset_id and account_type = 'USER_AVAILABLE';

  select id into v_locked_acct from public.ledger_accounts
  where owner_user_id = v_user_id and asset_id = v_asset_id and account_type = 'USER_LOCKED';

  insert into public.withdrawals (
    user_id, asset_network_id, destination_address, amount,
    status, risk_status, idempotency_key
  ) values (
    v_user_id, v_an_id, trim(p_destination_address), p_amount,
    'SCREENING', 'REVIEW', p_idempotency_key
  )
  returning * into v_wd;

  perform public.post_ledger_journal(
    'WITHDRAWAL_REQUEST',
    v_wd.id,
    'wd_lock:' || p_idempotency_key,
    'Lock funds for withdrawal request',
    v_user_id,
    jsonb_build_array(
      jsonb_build_object('ledger_account_id', v_avail_acct, 'direction', 'DEBIT', 'amount', p_amount, 'asset_id', v_asset_id),
      jsonb_build_object('ledger_account_id', v_locked_acct, 'direction', 'CREDIT', 'amount', p_amount, 'asset_id', v_asset_id)
    )
  );

  return v_wd;
end;
$$;

revoke all on function public.request_withdrawal(text, text, text, numeric, text, boolean) from public;
grant execute on function public.request_withdrawal(text, text, text, numeric, text, boolean) to authenticated;
