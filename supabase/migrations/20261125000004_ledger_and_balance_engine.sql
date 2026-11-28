-- Phase 5: Double-Entry Ledger, Balance Projections, Escrow Lock/Unlock, and Reconciliation

-- 1. Deferred constraint trigger ensuring every posted journal balances per asset.
create or replace function public.verify_journal_balanced()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_journal_id uuid := coalesce(new.journal_id, old.journal_id);
  v_unbalanced_count integer;
  v_entry_count integer;
begin
  select count(*) into v_entry_count
  from public.ledger_entries
  where journal_id = v_journal_id;

  if v_entry_count < 2 then
    raise exception 'Journal % must have at least 2 entries', v_journal_id;
  end if;

  select count(*) into v_unbalanced_count
  from (
    select
      asset_id,
      coalesce(sum(case when direction = 'DEBIT' then amount else 0 end), 0) as total_debits,
      coalesce(sum(case when direction = 'CREDIT' then amount else 0 end), 0) as total_credits
    from public.ledger_entries
    where journal_id = v_journal_id
    group by asset_id
    having coalesce(sum(case when direction = 'DEBIT' then amount else 0 end), 0)
        <> coalesce(sum(case when direction = 'CREDIT' then amount else 0 end), 0)
  ) diff;

  if v_unbalanced_count > 0 then
    raise exception 'Journal % is unbalanced (debits != credits)', v_journal_id;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_verify_journal_balanced on public.ledger_entries;
create constraint trigger trg_verify_journal_balanced
  after insert or update or delete on public.ledger_entries
  deferrable initially deferred
  for each row
  execute function public.verify_journal_balanced();

-- 2. Provision user and platform ledger accounts + balance row idempotently.
create or replace function public.provision_user_ledger_accounts(
  p_user_id uuid,
  p_asset_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_symbol text;
begin
  select symbol into v_symbol from public.assets where id = p_asset_id;
  if v_symbol is null then
    raise exception 'Unknown asset_id: %', p_asset_id;
  end if;

  insert into public.ledger_accounts (account_code, owner_user_id, asset_id, account_type)
  values
    ('USER:' || p_user_id::text || ':' || v_symbol || ':AVAILABLE', p_user_id, p_asset_id, 'USER_AVAILABLE'),
    ('USER:' || p_user_id::text || ':' || v_symbol || ':LOCKED', p_user_id, p_asset_id, 'USER_LOCKED')
  on conflict (account_code) do nothing;

  insert into public.balances (user_id, asset_id, available, locked, pending)
  values (p_user_id, p_asset_id, 0, 0, 0)
  on conflict (user_id, asset_id) do nothing;
end;
$$;

-- Provision platform-level accounts for each seeded asset.
insert into public.ledger_accounts (account_code, owner_user_id, asset_id, account_type)
select
  'PLATFORM:' || a.symbol || ':' || t.account_type,
  null,
  a.id,
  t.account_type
from public.assets a
cross join (
  values ('ESCROW'), ('FEE_REVENUE'), ('PROVIDER_SETTLEMENT'), ('SUSPENSE'), ('ADJUSTMENT')
) as t(account_type)
on conflict (account_code) do nothing;

-- 3. Idempotent balanced journal posting service (server-only).
create or replace function public.post_ledger_journal(
  p_reference_type text,
  p_reference_id uuid,
  p_idempotency_key text,
  p_description text,
  p_created_by uuid,
  p_entries jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_journal_id uuid;
  v_journal_id uuid;
  v_entry jsonb;
  v_account public.ledger_accounts;
  v_direction public.ledger_direction;
  v_amount numeric(30,8);
  v_asset_id uuid;
begin
  if p_idempotency_key is null or trim(p_idempotency_key) = '' then
    raise exception 'idempotency_key is required';
  end if;

  select id into v_existing_journal_id
  from public.ledger_journals
  where idempotency_key = p_idempotency_key;

  if v_existing_journal_id is not null then
    return v_existing_journal_id;
  end if;

  insert into public.ledger_journals (
    reference_type,
    reference_id,
    idempotency_key,
    description,
    status,
    created_by
  ) values (
    p_reference_type,
    p_reference_id,
    p_idempotency_key,
    p_description,
    'POSTED',
    p_created_by
  )
  returning id into v_journal_id;

  for v_entry in select * from jsonb_array_elements(p_entries)
  loop
    v_direction := (v_entry->>'direction')::public.ledger_direction;
    v_amount := (v_entry->>'amount')::numeric(30,8);
    v_asset_id := (v_entry->>'asset_id')::uuid;

    if v_amount <= 0 then
      raise exception 'Ledger entry amount must be positive';
    end if;

    select * into v_account
    from public.ledger_accounts
    where id = (v_entry->>'ledger_account_id')::uuid
      and is_active = true;

    if v_account.id is null then
      raise exception 'Active ledger account not found';
    end if;

    if v_account.asset_id <> v_asset_id then
      raise exception 'Ledger account asset mismatch';
    end if;

    insert into public.ledger_entries (
      journal_id,
      ledger_account_id,
      direction,
      amount,
      asset_id,
      metadata
    ) values (
      v_journal_id,
      v_account.id,
      v_direction,
      v_amount,
      v_asset_id,
      coalesce(v_entry->'metadata', '{}'::jsonb)
    );

    -- Project user balance updates under row-level lock.
    if v_account.owner_user_id is not null then
      perform public.provision_user_ledger_accounts(v_account.owner_user_id, v_asset_id);

      perform 1
      from public.balances
      where user_id = v_account.owner_user_id
        and asset_id = v_asset_id
      for update;

      if v_account.account_type = 'USER_AVAILABLE' then
        update public.balances
        set
          available = available + case when v_direction = 'CREDIT' then v_amount else -v_amount end,
          updated_at = now()
        where user_id = v_account.owner_user_id
          and asset_id = v_asset_id;
      elsif v_account.account_type = 'USER_LOCKED' then
        update public.balances
        set
          locked = locked + case when v_direction = 'CREDIT' then v_amount else -v_amount end,
          updated_at = now()
        where user_id = v_account.owner_user_id
          and asset_id = v_asset_id;
      end if;
    end if;
  end loop;

  return v_journal_id;
end;
$$;

-- 4. Escrow lock and unlock functions (atomic, idempotent, server-only).
create or replace function public.lock_funds_for_escrow(
  p_seller_id uuid,
  p_asset_id uuid,
  p_order_id uuid,
  p_quantity numeric(30,8),
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_avail_acct_id uuid;
  v_locked_acct_id uuid;
  v_journal_id uuid;
begin
  perform public.provision_user_ledger_accounts(p_seller_id, p_asset_id);

  select id into v_avail_acct_id
  from public.ledger_accounts
  where owner_user_id = p_seller_id
    and asset_id = p_asset_id
    and account_type = 'USER_AVAILABLE';

  select id into v_locked_acct_id
  from public.ledger_accounts
  where owner_user_id = p_seller_id
    and asset_id = p_asset_id
    and account_type = 'USER_LOCKED';

  v_journal_id := public.post_ledger_journal(
    'ORDER_ESCROW_LOCK',
    p_order_id,
    p_idempotency_key,
    'Lock seller funds for P2P order escrow',
    p_seller_id,
    jsonb_build_array(
      jsonb_build_object(
        'ledger_account_id', v_avail_acct_id,
        'direction', 'DEBIT',
        'amount', p_quantity,
        'asset_id', p_asset_id
      ),
      jsonb_build_object(
        'ledger_account_id', v_locked_acct_id,
        'direction', 'CREDIT',
        'amount', p_quantity,
        'asset_id', p_asset_id
      )
    )
  );

  insert into public.escrow_locks (order_id, seller_id, asset_id, quantity, status)
  values (p_order_id, p_seller_id, p_asset_id, p_quantity, 'LOCKED')
  on conflict (order_id) do nothing;

  return v_journal_id;
end;
$$;

create or replace function public.unlock_escrow_funds(
  p_order_id uuid,
  p_idempotency_key text,
  p_reason text default 'Order cancelled or expired'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lock public.escrow_locks;
  v_avail_acct_id uuid;
  v_locked_acct_id uuid;
  v_journal_id uuid;
begin
  select * into v_lock
  from public.escrow_locks
  where order_id = p_order_id
  for update;

  if v_lock.id is null then
    raise exception 'Escrow lock not found for order %', p_order_id;
  end if;

  if v_lock.status <> 'LOCKED' then
    raise exception 'Escrow lock for order % is not LOCKED (status=%)', p_order_id, v_lock.status;
  end if;

  select id into v_avail_acct_id
  from public.ledger_accounts
  where owner_user_id = v_lock.seller_id
    and asset_id = v_lock.asset_id
    and account_type = 'USER_AVAILABLE';

  select id into v_locked_acct_id
  from public.ledger_accounts
  where owner_user_id = v_lock.seller_id
    and asset_id = v_lock.asset_id
    and account_type = 'USER_LOCKED';

  v_journal_id := public.post_ledger_journal(
    'ORDER_ESCROW_UNLOCK',
    p_order_id,
    p_idempotency_key,
    p_reason,
    v_lock.seller_id,
    jsonb_build_array(
      jsonb_build_object(
        'ledger_account_id', v_locked_acct_id,
        'direction', 'DEBIT',
        'amount', v_lock.quantity,
        'asset_id', v_lock.asset_id
      ),
      jsonb_build_object(
        'ledger_account_id', v_avail_acct_id,
        'direction', 'CREDIT',
        'amount', v_lock.quantity,
        'asset_id', v_lock.asset_id
      )
    )
  );

  update public.escrow_locks
  set
    status = 'UNLOCKED',
    released_at = now(),
    updated_at = now()
  where id = v_lock.id;

  return v_journal_id;
end;
$$;

-- 5. Reconciliation query function comparing ledger entries against balance projections.
create or replace function public.run_ledger_reconciliation()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run_id uuid;
  v_mismatches jsonb;
  v_exception_count integer;
begin
  insert into public.reconciliation_runs (status) values ('RUNNING')
  returning id into v_run_id;

  with ledger_nets as (
    select
      la.owner_user_id as user_id,
      la.asset_id,
      coalesce(sum(case when la.account_type = 'USER_AVAILABLE'
        then (case when le.direction = 'CREDIT' then le.amount else -le.amount end) else 0 end), 0) as ledger_available,
      coalesce(sum(case when la.account_type = 'USER_LOCKED'
        then (case when le.direction = 'CREDIT' then le.amount else -le.amount end) else 0 end), 0) as ledger_locked
    from public.ledger_accounts la
    left join public.ledger_entries le on le.ledger_account_id = la.id
    where la.owner_user_id is not null
    group by la.owner_user_id, la.asset_id
  ),
  diffs as (
    select
      b.user_id,
      b.asset_id,
      b.available as balance_available,
      coalesce(ln.ledger_available, 0) as ledger_available,
      b.locked as balance_locked,
      coalesce(ln.ledger_locked, 0) as ledger_locked
    from public.balances b
    left join ledger_nets ln on ln.user_id = b.user_id and ln.asset_id = b.asset_id
    where b.available <> coalesce(ln.ledger_available, 0)
       or b.locked <> coalesce(ln.ledger_locked, 0)
  )
  select
    coalesce(jsonb_agg(to_jsonb(diffs)), '[]'::jsonb),
    count(*)::integer
  into v_mismatches, v_exception_count
  from diffs;

  update public.reconciliation_runs
  set
    completed_at = now(),
    status = case when v_exception_count = 0 then 'COMPLETED_CLEAN' else 'COMPLETED_WITH_EXCEPTIONS' end,
    total_exceptions = v_exception_count,
    report = jsonb_build_object('balance_mismatches', v_mismatches)
  where id = v_run_id;

  return v_run_id;
end;
$$;

-- Restrict all ledger/escrow/reconciliation functions to service_role only.
revoke all on function public.provision_user_ledger_accounts(uuid, uuid) from public;
grant execute on function public.provision_user_ledger_accounts(uuid, uuid) to service_role;

revoke all on function public.post_ledger_journal(text, uuid, text, text, uuid, jsonb) from public;
grant execute on function public.post_ledger_journal(text, uuid, text, text, uuid, jsonb) to service_role;

revoke all on function public.lock_funds_for_escrow(uuid, uuid, uuid, numeric, text) from public;
grant execute on function public.lock_funds_for_escrow(uuid, uuid, uuid, numeric, text) to service_role;

revoke all on function public.unlock_escrow_funds(uuid, text, text) from public;
grant execute on function public.unlock_escrow_funds(uuid, text, text) to service_role;

revoke all on function public.run_ledger_reconciliation() from public;
grant execute on function public.run_ledger_reconciliation() to service_role;

-- Narrow read-only policy for users to read their own balance projections.
drop policy if exists "users can read own balances" on public.balances;
create policy "users can read own balances"
on public.balances for select
using (auth.uid() = user_id and public.is_account_not_banned(auth.uid()));
