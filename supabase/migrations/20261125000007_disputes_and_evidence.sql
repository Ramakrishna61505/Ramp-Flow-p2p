-- Phase 8: Disputes, Private Evidence Storage, Support Queue, Internal Notes, and Financial Resolution RBAC

-- 1. Dispute messages table (supports participant-visible chat and admin-only internal notes).
create table if not exists public.dispute_messages (
  id uuid primary key default gen_random_uuid(),
  dispute_id uuid not null references public.disputes(id) on delete cascade,
  sender_user_id uuid not null references public.profiles(id) on delete restrict,
  is_internal_note boolean not null default false,
  body text not null,
  evidence_object_path text,
  created_at timestamptz not null default now()
);

create index if not exists idx_dispute_messages_dispute on public.dispute_messages(dispute_id, created_at);

alter table public.dispute_messages enable row level security;

-- 2. Admin authorization helper.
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
  select exists (
    select 1
    from public.admin_memberships am
    where am.user_id = p_user_id
      and am.is_active = true
      and (p_required_role is null or am.role = p_required_role)
  );
$$;

-- 3. Narrow RLS policies: participants read own disputes & non-internal messages; admins read all.
drop policy if exists "participants can read own disputes" on public.disputes;
create policy "participants can read own disputes"
on public.disputes for select
using (
  public.is_active_admin(auth.uid())
  or (
    public.is_account_not_banned(auth.uid())
    and exists (
      select 1 from public.orders o
      where o.id = disputes.order_id
        and (o.buyer_id = auth.uid() or o.seller_id = auth.uid())
    )
  )
);

drop policy if exists "participants can read non-internal dispute messages" on public.dispute_messages;
create policy "participants can read non-internal dispute messages"
on public.dispute_messages for select
using (
  public.is_active_admin(auth.uid())
  or (
    is_internal_note = false
    and public.is_account_not_banned(auth.uid())
    and exists (
      select 1
      from public.disputes d
      join public.orders o on o.id = d.order_id
      where d.id = dispute_messages.dispute_id
        and (o.buyer_id = auth.uid() or o.seller_id = auth.uid())
    )
  )
);

-- 4. Open dispute RPC -> locks order & escrow_locks in DISPUTED state.
create or replace function public.open_dispute(
  p_order_id uuid,
  p_category text,
  p_description text
)
returns public.disputes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_dispute public.disputes;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found';
  end if;

  if v_order.buyer_id <> v_user_id and v_order.seller_id <> v_user_id then
    raise exception 'Only order participants can open a dispute';
  end if;

  if v_order.status not in ('PAYMENT_CLAIMED', 'SELLER_CONFIRMATION_PENDING') then
    raise exception 'Dispute can only be opened after payment is claimed (status=%)', v_order.status;
  end if;

  update public.escrow_locks
  set status = 'DISPUTED', updated_at = now()
  where order_id = v_order.id and status = 'LOCKED';

  update public.orders
  set status = 'DISPUTED', version = version + 1, updated_at = now()
  where id = v_order.id;

  insert into public.disputes (order_id, opened_by, status, category, description)
  values (v_order.id, v_user_id, 'OPEN', trim(p_category), trim(p_description))
  returning * into v_dispute;

  insert into public.order_events (order_id, actor_user_id, event_type, from_status, to_status, reason)
  values (v_order.id, v_user_id, 'DISPUTE_OPENED', v_order.status, 'DISPUTED', p_category);

  insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason, after_state)
  values (
    v_user_id,
    'CREATE',
    'disputes',
    v_dispute.id,
    p_category,
    jsonb_build_object('order_id', v_order.id, 'status', 'OPEN')
  );

  return v_dispute;
end;
$$;

-- 5. Add dispute message or admin internal note.
create or replace function public.add_dispute_message(
  p_dispute_id uuid,
  p_body text,
  p_is_internal_note boolean default false,
  p_evidence_object_path text default null
)
returns public.dispute_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_admin boolean := public.is_active_admin(v_user_id);
  v_dispute public.disputes;
  v_order public.orders;
  v_msg public.dispute_messages;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_dispute from public.disputes where id = p_dispute_id;
  if v_dispute.id is null then
    raise exception 'Dispute not found';
  end if;

  select * into v_order from public.orders where id = v_dispute.order_id;

  if p_is_internal_note and not v_is_admin then
    raise exception 'Only admins can create internal notes';
  end if;

  if not v_is_admin and v_order.buyer_id <> v_user_id and v_order.seller_id <> v_user_id then
    raise exception 'Unauthorized to post in this dispute';
  end if;

  insert into public.dispute_messages (
    dispute_id, sender_user_id, is_internal_note, body, evidence_object_path
  ) values (
    p_dispute_id, v_user_id, p_is_internal_note, trim(p_body), p_evidence_object_path
  )
  returning * into v_msg;

  if v_is_admin then
    insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason)
    values (v_user_id, 'UPDATE', 'disputes', p_dispute_id,
      case when p_is_internal_note then 'Added internal note' else 'Posted admin message' end);
  end if;

  return v_msg;
end;
$$;

-- 6. Resolve dispute (SUPER_ADMIN only for financial settlement/refund).
create or replace function public.resolve_dispute(
  p_dispute_id uuid,
  p_resolution_code text,
  p_reason text,
  p_idempotency_key text
)
returns public.disputes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_dispute public.disputes;
  v_order public.orders;
  v_lock public.escrow_locks;
  v_seller_locked_acct uuid;
  v_seller_avail_acct uuid;
  v_buyer_avail_acct uuid;
  v_fee_acct uuid;
  v_buyer_net numeric(30,8);
  v_entries jsonb;
begin
  if v_admin_id is null or not public.is_active_admin(v_admin_id, 'SUPER_ADMIN') then
    raise exception 'SUPER_ADMIN permission required for financial dispute resolution';
  end if;

  if p_resolution_code not in ('RELEASE_TO_BUYER', 'REFUND_TO_SELLER') then
    raise exception 'Invalid resolution code: %', p_resolution_code;
  end if;

  if p_reason is null or trim(p_reason) = '' then
    raise exception 'Resolution reason is mandatory';
  end if;

  select * into v_dispute from public.disputes where id = p_dispute_id for update;
  if v_dispute.id is null or v_dispute.status in ('RESOLVED', 'CLOSED') then
    raise exception 'Dispute not found or already resolved';
  end if;

  select * into v_order from public.orders where id = v_dispute.order_id for update;
  select * into v_lock from public.escrow_locks where order_id = v_order.id for update;
  if v_lock.id is null or v_lock.status <> 'DISPUTED' then
    raise exception 'Escrow lock is not in DISPUTED state';
  end if;

  perform public.provision_user_ledger_accounts(v_order.buyer_id, v_order.asset_id);
  perform public.provision_user_ledger_accounts(v_order.seller_id, v_order.asset_id);

  select id into v_seller_locked_acct from public.ledger_accounts
  where owner_user_id = v_order.seller_id and asset_id = v_order.asset_id and account_type = 'USER_LOCKED';

  select id into v_seller_avail_acct from public.ledger_accounts
  where owner_user_id = v_order.seller_id and asset_id = v_order.asset_id and account_type = 'USER_AVAILABLE';

  select id into v_buyer_avail_acct from public.ledger_accounts
  where owner_user_id = v_order.buyer_id and asset_id = v_order.asset_id and account_type = 'USER_AVAILABLE';

  select id into v_fee_acct from public.ledger_accounts
  where owner_user_id is null and asset_id = v_order.asset_id and account_type = 'FEE_REVENUE';

  if p_resolution_code = 'RELEASE_TO_BUYER' then
    v_buyer_net := v_order.quantity - v_order.buyer_fee;
    v_entries := jsonb_build_array(
      jsonb_build_object('ledger_account_id', v_seller_locked_acct, 'direction', 'DEBIT', 'amount', v_order.quantity, 'asset_id', v_order.asset_id),
      jsonb_build_object('ledger_account_id', v_buyer_avail_acct, 'direction', 'CREDIT', 'amount', v_buyer_net, 'asset_id', v_order.asset_id)
    );
    if v_order.buyer_fee > 0 then
      v_entries := v_entries || jsonb_build_array(
        jsonb_build_object('ledger_account_id', v_fee_acct, 'direction', 'CREDIT', 'amount', v_order.buyer_fee, 'asset_id', v_order.asset_id)
      );
    end if;

    perform public.post_ledger_journal('DISPUTE_RESOLUTION', v_dispute.id, 'dispute:' || p_idempotency_key, p_reason, v_admin_id, v_entries);
    update public.escrow_locks set status = 'RELEASED', released_at = now(), updated_at = now() where id = v_lock.id;
    update public.orders set status = 'COMPLETED', completed_at = now(), updated_at = now() where id = v_order.id;
  else
    v_entries := jsonb_build_array(
      jsonb_build_object('ledger_account_id', v_seller_locked_acct, 'direction', 'DEBIT', 'amount', v_order.quantity, 'asset_id', v_order.asset_id),
      jsonb_build_object('ledger_account_id', v_seller_avail_acct, 'direction', 'CREDIT', 'amount', v_order.quantity, 'asset_id', v_order.asset_id)
    );
    perform public.post_ledger_journal('DISPUTE_RESOLUTION', v_dispute.id, 'dispute:' || p_idempotency_key, p_reason, v_admin_id, v_entries);
    update public.escrow_locks set status = 'UNLOCKED', released_at = now(), updated_at = now() where id = v_lock.id;
    update public.orders set status = 'REFUNDED', updated_at = now() where id = v_order.id;
  end if;

  update public.disputes
  set
    status = 'RESOLVED',
    resolution_code = p_resolution_code,
    resolution_reason = p_reason,
    resolved_by = v_admin_id,
    resolved_at = now(),
    updated_at = now()
  where id = v_dispute.id
  returning * into v_dispute;

  insert into public.audit_logs (actor_user_id, action, target_type, target_id, reason, before_state, after_state)
  values (
    v_admin_id,
    'DISPUTE_RESOLUTION',
    'disputes',
    v_dispute.id,
    p_reason,
    jsonb_build_object('status', 'OPEN', 'order_status', 'DISPUTED'),
    jsonb_build_object('status', 'RESOLVED', 'resolution_code', p_resolution_code)
  );

  return v_dispute;
end;
$$;

revoke all on function public.open_dispute(uuid, text, text) from public;
grant execute on function public.open_dispute(uuid, text, text) to authenticated;

revoke all on function public.add_dispute_message(uuid, text, boolean, text) from public;
grant execute on function public.add_dispute_message(uuid, text, boolean, text) to authenticated;

revoke all on function public.resolve_dispute(uuid, text, text, text) from public;
grant execute on function public.resolve_dispute(uuid, text, text, text) to authenticated;
