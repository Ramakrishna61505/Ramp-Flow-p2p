create table public.p2p_order_requests (
  user_id uuid not null references public.profiles(id) on delete restrict,
  idempotency_key text not null check (
    length(btrim(idempotency_key)) between 1 and 255
  ),
  ad_id uuid not null references public.ads(id) on delete restrict,
  quantity numeric(30,8) not null check (quantity > 0),
  payment_method_id uuid not null references public.payment_methods(id) on delete restrict,
  order_id uuid unique references public.orders(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (user_id, idempotency_key)
);

revoke all on table public.p2p_order_requests from public, anon, authenticated;

insert into public.p2p_order_requests (
  user_id,
  idempotency_key,
  ad_id,
  quantity,
  payment_method_id,
  order_id
)
select
  o.buyer_id,
  substring(lj.idempotency_key from length('escrow_lock:') + 1),
  o.ad_id,
  o.quantity,
  o.payment_method_id,
  o.id
from public.ledger_journals lj
join public.orders o
  on lj.reference_type = 'ORDER_ESCROW_LOCK'
  and lj.reference_id = o.id
where left(lj.idempotency_key, length('escrow_lock:')) = 'escrow_lock:'
  and o.payment_method_id is not null
on conflict (user_id, idempotency_key) do nothing;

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
  v_request public.p2p_order_requests;
begin
  if v_taker_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active(v_taker_id) then
    raise exception 'Your account is not active';
  end if;

  if p_idempotency_key is null
    or length(btrim(p_idempotency_key)) not between 1 and 255 then
    raise exception 'idempotency_key must contain 1 to 255 characters';
  end if;

  insert into public.p2p_order_requests (
    user_id,
    idempotency_key,
    ad_id,
    quantity,
    payment_method_id
  )
  values (
    v_taker_id,
    p_idempotency_key,
    p_ad_id,
    p_quantity,
    p_payment_method_id
  )
  on conflict (user_id, idempotency_key) do nothing;

  select * into v_request
  from public.p2p_order_requests
  where user_id = v_taker_id
    and idempotency_key = p_idempotency_key
  for update;

  if v_request.ad_id is distinct from p_ad_id
    or v_request.quantity is distinct from p_quantity
    or v_request.payment_method_id is distinct from p_payment_method_id then
    raise exception 'Idempotency key was already used with different request parameters';
  end if;

  if v_request.order_id is not null then
    select * into v_order
    from public.orders
    where id = v_request.order_id;

    if not found then
      raise exception 'Idempotency record references a missing order';
    end if;

    return v_order;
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
    'escrow_lock:' || v_order.id::text
  );

  update public.p2p_order_requests
  set order_id = v_order.id
  where user_id = v_taker_id
    and idempotency_key = p_idempotency_key;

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

revoke all on function public.create_p2p_order(uuid, numeric, uuid, text) from public;
grant execute on function public.create_p2p_order(uuid, numeric, uuid, text) to authenticated;
