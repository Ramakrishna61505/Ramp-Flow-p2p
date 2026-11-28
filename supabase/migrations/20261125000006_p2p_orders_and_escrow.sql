-- Phase 7: P2P Order Lifecycle, Atomic Escrow Lock/Settlement, Expiry, Timeline, and Notifications

-- 1. Narrow participant-only read policies on orders and order_events (no direct client writes).
drop policy if exists "participants can read own orders" on public.orders;
create policy "participants can read own orders"
on public.orders for select
using (
  (auth.uid() = buyer_id or auth.uid() = seller_id)
  and public.is_account_not_banned(auth.uid())
);

drop policy if exists "participants can read own order events" on public.order_events;
create policy "participants can read own order events"
on public.order_events for select
using (
  exists (
    select 1 from public.orders o
    where o.id = order_events.order_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid())
  )
  and public.is_account_not_banned(auth.uid())
);

-- 2. Create P2P order with atomic escrow lock, ad inventory decrement, timeline event, and notification.
create or replace function public.create_p2p_order(
  p_ad_id uuid,
  p_quantity numeric(30,8),
  p_payment_method_id uuid,
  p_idempotency_key text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_taker_id uuid := auth.uid();
  v_ad public.ads;
  v_buyer_id uuid;
  v_seller_id uuid;
  v_buyer_fee_bps integer := 50;
  v_seller_fee_bps integer := 50;
  v_gross_fiat numeric(30,8);
  v_buyer_fee numeric(30,8);
  v_seller_fee numeric(30,8);
  v_new_remaining numeric(30,8);
  v_order public.orders;
begin
  if v_taker_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active(v_taker_id) then
    raise exception 'Your account is not active';
  end if;

  select * into v_ad
  from public.ads
  where id = p_ad_id
  for update;

  if v_ad.id is null or v_ad.status <> 'ONLINE' then
    raise exception 'Ad is not available';
  end if;

  if v_ad.owner_user_id = v_taker_id then
    raise exception 'Cannot trade against your own ad';
  end if;

  if not public.is_account_active(v_ad.owner_user_id) then
    raise exception 'Counterparty account is not active';
  end if;

  if p_quantity <= 0 or p_quantity > v_ad.remaining_quantity then
    raise exception 'Requested quantity exceeds ad remaining quantity';
  end if;

  if not exists (
    select 1 from public.ad_payment_methods apm
    where apm.ad_id = v_ad.id and apm.payment_method_id = p_payment_method_id
  ) then
    raise exception 'Selected payment method is not supported by this ad';
  end if;

  v_gross_fiat := round(p_quantity * v_ad.price_inr, 2);
  if v_gross_fiat < v_ad.min_fiat or v_gross_fiat > v_ad.max_fiat then
    raise exception 'Order INR amount is outside ad limits';
  end if;

  if v_ad.side = 'SELL' then
    v_seller_id := v_ad.owner_user_id;
    v_buyer_id := v_taker_id;
  else
    v_buyer_id := v_ad.owner_user_id;
    v_seller_id := v_taker_id;
  end if;

  select fc.buyer_fee_bps, fc.seller_fee_bps
  into v_buyer_fee_bps, v_seller_fee_bps
  from public.fee_configs fc
  where fc.asset_id = v_ad.asset_id
    and fc.is_active = true
    and fc.effective_from <= now()
    and (fc.effective_to is null or fc.effective_to > now())
  order by fc.effective_from desc
  limit 1;

  v_buyer_fee_bps := coalesce(v_buyer_fee_bps, 50);
  v_seller_fee_bps := coalesce(v_seller_fee_bps, 50);
  v_buyer_fee := round(p_quantity * v_buyer_fee_bps / 10000.0, 8);
  v_seller_fee := round(p_quantity * v_seller_fee_bps / 10000.0, 8);

  v_new_remaining := v_ad.remaining_quantity - p_quantity;
  update public.ads
  set
    remaining_quantity = v_new_remaining,
    status = case when (v_new_remaining * v_ad.price_inr) < v_ad.min_fiat then 'OFFLINE' else status end,
    version = version + 1,
    updated_at = now()
  where id = v_ad.id;

  insert into public.orders (
    buyer_id, seller_id, ad_id, asset_id, fiat_code,
    quantity, price_inr, gross_fiat_amount,
    buyer_fee, seller_fee, fee_snapshot,
    payment_method_id, payment_deadline, status
  ) values (
    v_buyer_id, v_seller_id, v_ad.id, v_ad.asset_id, 'INR',
    p_quantity, v_ad.price_inr, v_gross_fiat,
    v_buyer_fee, v_seller_fee,
    jsonb_build_object(
      'buyer_fee_bps', v_buyer_fee_bps,
      'seller_fee_bps', v_seller_fee_bps,
      'calculated_at', now()
    ),
    p_payment_method_id,
    now() + make_interval(mins => v_ad.payment_window_min),
    'AWAITING_PAYMENT'
  )
  returning * into v_order;

  perform public.lock_funds_for_escrow(
    v_seller_id,
    v_ad.asset_id,
    v_order.id,
    p_quantity,
    'escrow_lock:' || p_idempotency_key
  );

  insert into public.order_events (order_id, actor_user_id, event_type, from_status, to_status, metadata)
  values (
    v_order.id,
    v_taker_id,
    'ORDER_CREATED',
    'CREATED',
    'AWAITING_PAYMENT',
    jsonb_build_object('payment_deadline', v_order.payment_deadline)
  );

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_seller_id,
    'ORDER_CREATED',
    'New P2P Order',
    'Escrow locked for a new INR P2P order.',
    jsonb_build_object('order_id', v_order.id)
  );

  return v_order;
end;
$$;

-- 3. Buyer marks payment made (idempotent/non-duplicable, enforces deadline).
create or replace function public.mark_payment_made(
  p_order_id uuid,
  p_evidence_ref text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found';
  end if;

  if v_order.buyer_id <> v_user_id then
    raise exception 'Only the buyer can mark payment made';
  end if;

  if v_order.status <> 'AWAITING_PAYMENT' or v_order.payment_claimed_at is not null then
    raise exception 'Payment has already been claimed or order is not awaiting payment';
  end if;

  if now() > v_order.payment_deadline then
    raise exception 'Payment window has expired';
  end if;

  update public.orders
  set
    status = 'SELLER_CONFIRMATION_PENDING',
    payment_claimed_at = now(),
    version = version + 1,
    updated_at = now()
  where id = v_order.id
  returning * into v_order;

  insert into public.order_events (order_id, actor_user_id, event_type, from_status, to_status, metadata)
  values (
    v_order.id,
    v_user_id,
    'PAYMENT_CLAIMED',
    'AWAITING_PAYMENT',
    'SELLER_CONFIRMATION_PENDING',
    jsonb_build_object('evidence_ref', p_evidence_ref)
  );

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_order.seller_id,
    'PAYMENT_CLAIMED',
    'Buyer marked payment made',
    'Verify INR receipt in your bank/UPI app before releasing crypto.',
    jsonb_build_object('order_id', v_order.id)
  );

  return v_order;
end;
$$;

-- 4. Seller confirms payment receipt -> releases escrow to buyer and credits FEE_REVENUE.
create or replace function public.confirm_payment_received(
  p_order_id uuid,
  p_idempotency_key text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_lock public.escrow_locks;
  v_seller_locked_acct uuid;
  v_buyer_avail_acct uuid;
  v_fee_acct uuid;
  v_buyer_net numeric(30,8);
  v_entries jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found';
  end if;

  if v_order.seller_id <> v_user_id then
    raise exception 'Only the seller can confirm payment receipt';
  end if;

  if v_order.status not in ('PAYMENT_CLAIMED', 'SELLER_CONFIRMATION_PENDING') then
    raise exception 'Order is not eligible for settlement (status=%)', v_order.status;
  end if;

  if v_order.risk_status <> 'CLEAR' then
    raise exception 'Order is held for risk review';
  end if;

  select * into v_lock from public.escrow_locks where order_id = v_order.id for update;
  if v_lock.id is null or v_lock.status <> 'LOCKED' then
    raise exception 'Escrow lock is not active';
  end if;

  perform public.provision_user_ledger_accounts(v_order.buyer_id, v_order.asset_id);

  select id into v_seller_locked_acct
  from public.ledger_accounts
  where owner_user_id = v_order.seller_id and asset_id = v_order.asset_id and account_type = 'USER_LOCKED';

  select id into v_buyer_avail_acct
  from public.ledger_accounts
  where owner_user_id = v_order.buyer_id and asset_id = v_order.asset_id and account_type = 'USER_AVAILABLE';

  select id into v_fee_acct
  from public.ledger_accounts
  where owner_user_id is null and asset_id = v_order.asset_id and account_type = 'FEE_REVENUE';

  v_buyer_net := v_order.quantity - v_order.buyer_fee;

  v_entries := jsonb_build_array(
    jsonb_build_object(
      'ledger_account_id', v_seller_locked_acct,
      'direction', 'DEBIT',
      'amount', v_order.quantity,
      'asset_id', v_order.asset_id
    ),
    jsonb_build_object(
      'ledger_account_id', v_buyer_avail_acct,
      'direction', 'CREDIT',
      'amount', v_buyer_net,
      'asset_id', v_order.asset_id
    )
  );

  if v_order.buyer_fee > 0 then
    v_entries := v_entries || jsonb_build_array(
      jsonb_build_object(
        'ledger_account_id', v_fee_acct,
        'direction', 'CREDIT',
        'amount', v_order.buyer_fee,
        'asset_id', v_order.asset_id
      )
    );
  end if;

  perform public.post_ledger_journal(
    'ORDER_SETTLEMENT',
    v_order.id,
    'settle:' || p_idempotency_key,
    'Release P2P order escrow to buyer',
    v_user_id,
    v_entries
  );

  update public.escrow_locks
  set status = 'RELEASED', released_at = now(), updated_at = now()
  where id = v_lock.id;

  update public.orders
  set
    status = 'COMPLETED',
    seller_confirmed_at = now(),
    completed_at = now(),
    version = version + 1,
    updated_at = now()
  where id = v_order.id
  returning * into v_order;

  insert into public.order_events (order_id, actor_user_id, event_type, from_status, to_status)
  values (v_order.id, v_user_id, 'ORDER_COMPLETED', 'SELLER_CONFIRMATION_PENDING', 'COMPLETED');

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_order.buyer_id,
    'ORDER_COMPLETED',
    'Crypto Released',
    'Seller confirmed INR receipt and crypto has been credited to your balance.',
    jsonb_build_object('order_id', v_order.id)
  );

  return v_order;
end;
$$;

-- 5. Cancel or expire order -> always unlocks escrow back to seller, never releases to buyer.
create or replace function public.cancel_or_expire_order(
  p_order_id uuid,
  p_is_expiry boolean default false,
  p_reason text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_target_status public.order_status;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found';
  end if;

  if v_order.status not in ('CREATED', 'FUNDS_LOCKED', 'AWAITING_PAYMENT') then
    raise exception 'Order cannot be cancelled or expired in status %', v_order.status;
  end if;

  if p_is_expiry then
    if now() <= v_order.payment_deadline then
      raise exception 'Payment deadline has not passed yet';
    end if;
    v_target_status := 'EXPIRED';
  else
    if v_user_id is null or v_order.buyer_id <> v_user_id then
      raise exception 'Only the buyer can cancel an awaiting-payment order';
    end if;
    v_target_status := 'CANCELLED';
  end if;

  perform public.unlock_escrow_funds(
    v_order.id,
    'unlock:' || v_order.id::text,
    coalesce(p_reason, v_target_status::text)
  );

  update public.ads
  set remaining_quantity = remaining_quantity + v_order.quantity, updated_at = now()
  where id = v_order.ad_id;

  update public.orders
  set
    status = v_target_status,
    version = version + 1,
    updated_at = now()
  where id = v_order.id
  returning * into v_order;

  insert into public.order_events (order_id, actor_user_id, event_type, from_status, to_status, reason)
  values (v_order.id, v_user_id, v_target_status::text, 'AWAITING_PAYMENT', v_target_status, p_reason);

  return v_order;
end;
$$;

revoke all on function public.create_p2p_order(uuid, numeric, uuid, text) from public;
grant execute on function public.create_p2p_order(uuid, numeric, uuid, text) to authenticated;

revoke all on function public.mark_payment_made(uuid, text) from public;
grant execute on function public.mark_payment_made(uuid, text) to authenticated;

revoke all on function public.confirm_payment_received(uuid, text) from public;
grant execute on function public.confirm_payment_received(uuid, text) to authenticated;

revoke all on function public.cancel_or_expire_order(uuid, boolean, text) from public;
grant execute on function public.cancel_or_expire_order(uuid, boolean, text) to authenticated;
