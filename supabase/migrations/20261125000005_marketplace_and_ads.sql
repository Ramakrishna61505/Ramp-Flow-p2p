-- Phase 6: Marketplace, Ads, Payment Method Isolation, and Server-Side Fee Quoting

-- 1. Safe marketplace listing function: exposes only public wallet_name and payment method types,
-- never exposing user emails, upi_id, account_number_token, or ifsc_code.
create or replace function public.list_marketplace_ads(
  p_side public.trade_side default null,
  p_asset_symbol text default null
)
returns table (
  ad_id uuid,
  owner_wallet_name text,
  side public.trade_side,
  asset_symbol text,
  fiat_code text,
  price_inr numeric(30,8),
  remaining_quantity numeric(30,8),
  min_fiat numeric(30,8),
  max_fiat numeric(30,8),
  payment_window_min integer,
  terms text,
  payment_method_types public.payment_method_type[]
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.id as ad_id,
    p.wallet_name::text as owner_wallet_name,
    a.side,
    ast.symbol as asset_symbol,
    a.fiat_code,
    a.price_inr,
    a.remaining_quantity,
    a.min_fiat,
    a.max_fiat,
    a.payment_window_min,
    a.terms,
    coalesce(
      array_agg(distinct pm.method_type) filter (where pm.id is not null),
      '{}'::public.payment_method_type[]
    ) as payment_method_types
  from public.ads a
  join public.profiles p on p.id = a.owner_user_id
  join public.assets ast on ast.id = a.asset_id
  left join public.ad_payment_methods apm on apm.ad_id = a.id
  left join public.payment_methods pm on pm.id = apm.payment_method_id and pm.is_active = true
  where a.status = 'ONLINE'
    and p.account_status = 'ACTIVE'
    and public.is_account_not_banned(auth.uid())
    and (p_side is null or a.side = p_side)
    and (p_asset_symbol is null or ast.symbol = p_asset_symbol)
  group by a.id, p.wallet_name, ast.symbol
  order by
    case when a.side = 'SELL' then a.price_inr end asc,
    case when a.side = 'BUY' then a.price_inr end desc,
    a.created_at desc;
$$;

-- 2. Server-side ad creation with max-10 active ads, <=3 payment methods, and SELL inventory check.
create or replace function public.create_ad(
  p_side public.trade_side,
  p_asset_symbol text,
  p_price_inr numeric(30,8),
  p_total_quantity numeric(30,8),
  p_min_fiat numeric(30,8),
  p_max_fiat numeric(30,8),
  p_payment_window_min integer,
  p_payment_method_ids uuid[],
  p_terms text default null,
  p_publish_online boolean default false
)
returns public.ads
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_asset_id uuid;
  v_active_ad_count integer;
  v_valid_pm_count integer;
  v_available numeric(30,8);
  v_status public.ad_status;
  v_ad public.ads;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active(v_user_id) then
    raise exception 'Account is not active';
  end if;

  select id into v_asset_id from public.assets where symbol = p_asset_symbol;
  if v_asset_id is null then
    raise exception 'Unsupported asset: %', p_asset_symbol;
  end if;

  if p_price_inr <= 0 or p_total_quantity <= 0 or p_min_fiat <= 0 or p_max_fiat < p_min_fiat then
    raise exception 'Invalid price, quantity, or min/max INR limits';
  end if;

  if p_payment_window_min < 5 or p_payment_window_min > 120 then
    raise exception 'Payment window must be between 5 and 120 minutes';
  end if;

  if coalesce(array_length(p_payment_method_ids, 1), 0) < 1
     or coalesce(array_length(p_payment_method_ids, 1), 0) > 3 then
    raise exception 'Select between 1 and 3 payment methods';
  end if;

  select count(*) into v_active_ad_count
  from public.ads
  where owner_user_id = v_user_id
    and status in ('ONLINE', 'OFFLINE');

  if v_active_ad_count >= 10 then
    raise exception 'Maximum 10 active ads allowed per user';
  end if;

  select count(*) into v_valid_pm_count
  from public.payment_methods
  where id = any(p_payment_method_ids)
    and user_id = v_user_id
    and is_active = true;

  if v_valid_pm_count <> array_length(p_payment_method_ids, 1) then
    raise exception 'One or more payment methods are invalid or unauthorized';
  end if;

  if p_side = 'SELL' then
    select coalesce(available, 0) into v_available
    from public.balances
    where user_id = v_user_id and asset_id = v_asset_id;

    if coalesce(v_available, 0) < p_total_quantity then
      raise exception 'Insufficient available balance for SELL ad';
    end if;
  end if;

  if p_publish_online and (p_total_quantity * p_price_inr) >= p_min_fiat then
    v_status := 'ONLINE';
  else
    v_status := 'OFFLINE';
  end if;

  insert into public.ads (
    owner_user_id, side, asset_id, fiat_code, price_inr,
    total_quantity, remaining_quantity, min_fiat, max_fiat,
    terms, payment_window_min, status
  ) values (
    v_user_id, p_side, v_asset_id, 'INR', p_price_inr,
    p_total_quantity, p_total_quantity, p_min_fiat, p_max_fiat,
    p_terms, p_payment_window_min, v_status
  )
  returning * into v_ad;

  insert into public.ad_payment_methods (ad_id, payment_method_id)
  select v_ad.id, pm_id
  from unnest(p_payment_method_ids) as pm_id
  on conflict do nothing;

  return v_ad;
end;
$$;

-- 3. Server-side price & fee quote calculation (prevents self-trade and generates fee snapshot).
create or replace function public.calculate_order_quote(
  p_ad_id uuid,
  p_quantity numeric(30,8)
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ad public.ads;
  v_buyer_fee_bps integer := 50;
  v_seller_fee_bps integer := 50;
  v_gross_fiat numeric(30,8);
  v_buyer_fee numeric(30,8);
  v_seller_fee numeric(30,8);
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_ad from public.ads where id = p_ad_id and status = 'ONLINE';
  if v_ad.id is null then
    raise exception 'Ad is not available';
  end if;

  if v_ad.owner_user_id = v_user_id then
    raise exception 'Cannot trade against your own ad';
  end if;

  if p_quantity <= 0 or p_quantity > v_ad.remaining_quantity then
    raise exception 'Requested quantity exceeds ad remaining quantity';
  end if;

  v_gross_fiat := round(p_quantity * v_ad.price_inr, 2);
  if v_gross_fiat < v_ad.min_fiat or v_gross_fiat > v_ad.max_fiat then
    raise exception 'Order INR amount (%) is outside ad limits (% - %)', v_gross_fiat, v_ad.min_fiat, v_ad.max_fiat;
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

  return jsonb_build_object(
    'ad_id', v_ad.id,
    'quantity', p_quantity,
    'price_inr', v_ad.price_inr,
    'gross_fiat_amount', v_gross_fiat,
    'buyer_fee', v_buyer_fee,
    'seller_fee', v_seller_fee,
    'fee_snapshot', jsonb_build_object(
      'buyer_fee_bps', v_buyer_fee_bps,
      'seller_fee_bps', v_seller_fee_bps,
      'calculated_at', now()
    )
  );
end;
$$;

revoke all on function public.list_marketplace_ads(public.trade_side, text) from public;
grant execute on function public.list_marketplace_ads(public.trade_side, text) to authenticated;

revoke all on function public.create_ad(public.trade_side, text, numeric, numeric, numeric, numeric, integer, uuid[], text, boolean) from public;
grant execute on function public.create_ad(public.trade_side, text, numeric, numeric, numeric, numeric, integer, uuid[], text, boolean) to authenticated;

revoke all on function public.calculate_order_quote(uuid, numeric) from public;
grant execute on function public.calculate_order_quote(uuid, numeric) to authenticated;
