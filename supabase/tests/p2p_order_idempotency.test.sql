begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (
  id,
  aud,
  role,
  email,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '11111111-1111-4111-8111-111111111101',
    'authenticated',
    'authenticated',
    'seller-local-test@example.invalid',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'authenticated',
    'authenticated',
    'buyer-local-test@example.invalid',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  ),
  (
    '66666666-6666-4666-8666-666666666606',
    'authenticated',
    'authenticated',
    'second-buyer-local-test@example.invalid',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  );

create temporary table p2p_order_test_ids (
  ad_id uuid not null,
  asset_id uuid not null,
  payment_method_id uuid not null
) on commit drop;

insert into p2p_order_test_ids (ad_id, asset_id, payment_method_id)
select
  '33333333-3333-4333-8333-333333333303',
  a.id,
  '44444444-4444-4444-8444-444444444404'
from public.assets a
where a.symbol = 'USDT';

insert into public.fee_configs (
  asset_id,
  buyer_fee_bps,
  seller_fee_bps,
  is_active,
  created_by
)
select asset_id, 50, 0, true, '11111111-1111-4111-8111-111111111101'
from p2p_order_test_ids;

select public.provision_user_ledger_accounts(
  '11111111-1111-4111-8111-111111111101',
  asset_id
)
from p2p_order_test_ids;

select public.post_ledger_journal(
  'LOCAL_TEST_DEPOSIT',
  '55555555-5555-4555-8555-555555555505',
  'local-test:p2p-order-idempotency:deposit',
  'Synthetic seller balance for local SQL tests',
  '11111111-1111-4111-8111-111111111101',
  jsonb_build_array(
    jsonb_build_object(
      'ledger_account_id',
      (
        select la.id
        from public.ledger_accounts la
        join p2p_order_test_ids ids on ids.asset_id = la.asset_id
        where la.owner_user_id is null
          and la.account_type = 'PROVIDER_SETTLEMENT'
      ),
      'direction', 'DEBIT',
      'amount', 100,
      'asset_id', (select asset_id from p2p_order_test_ids)
    ),
    jsonb_build_object(
      'ledger_account_id',
      (
        select la.id
        from public.ledger_accounts la
        join p2p_order_test_ids ids on ids.asset_id = la.asset_id
        where la.owner_user_id = '11111111-1111-4111-8111-111111111101'
          and la.account_type = 'USER_AVAILABLE'
      ),
      'direction', 'CREDIT',
      'amount', 100,
      'asset_id', (select asset_id from p2p_order_test_ids)
    )
  )
);

insert into public.payment_methods (
  id,
  user_id,
  method_type,
  label,
  account_holder_name,
  upi_id,
  is_verified,
  is_active
)
select
  payment_method_id,
  '11111111-1111-4111-8111-111111111101',
  'UPI',
  'Synthetic local UPI',
  'Local Test Seller',
  'seller-local@invalid',
  true,
  true
from p2p_order_test_ids;

insert into public.ads (
  id,
  owner_user_id,
  side,
  asset_id,
  fiat_code,
  price_inr,
  total_quantity,
  remaining_quantity,
  min_fiat,
  max_fiat,
  payment_window_min,
  status
)
select
  ad_id,
  '11111111-1111-4111-8111-111111111101',
  'SELL',
  asset_id,
  'INR',
  90,
  50,
  50,
  900,
  90000,
  15,
  'ONLINE'
from p2p_order_test_ids;

insert into public.ad_payment_methods (ad_id, payment_method_id)
select ad_id, payment_method_id from p2p_order_test_ids;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222202', true);

create temporary table p2p_order_test_attempts (
  attempt integer primary key,
  order_id uuid not null
) on commit drop;

insert into p2p_order_test_attempts (attempt, order_id)
select 1, (public.create_p2p_order(
  ad_id,
  10,
  payment_method_id,
  'same-create-order-request'
)).id
from p2p_order_test_ids;

insert into p2p_order_test_attempts (attempt, order_id)
select 2, (public.create_p2p_order(
  ad_id,
  10,
  payment_method_id,
  'same-create-order-request'
)).id
from p2p_order_test_ids;

select throws_ok(
  $$select public.create_p2p_order(ad_id, 11, payment_method_id, 'same-create-order-request') from p2p_order_test_ids$$,
  'P0001',
  'Idempotency key was already used with different request parameters',
  'reusing a key with changed request parameters is rejected'
);

select ok(
  (
    select c.relrowsecurity
    from pg_class c
    where c.oid = 'public.p2p_order_requests'::regclass
  ),
  'order request records have row-level security enabled'
);

select ok(
  not has_table_privilege('authenticated', 'public.p2p_order_requests', 'SELECT')
    and not has_table_privilege('authenticated', 'public.p2p_order_requests', 'INSERT'),
  'authenticated clients cannot directly access order request records'
);

select ok(
  not has_table_privilege('service_role', 'public.p2p_order_requests', 'SELECT')
    and not has_table_privilege('service_role', 'public.p2p_order_requests', 'INSERT'),
  'service role must use the RPC instead of direct request-table access'
);

select set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666606', true);

insert into p2p_order_test_attempts (attempt, order_id)
select 3, (public.create_p2p_order(
  ad_id,
  10,
  payment_method_id,
  'same-create-order-request'
)).id
from p2p_order_test_ids;

select is(
  (select order_id::text from p2p_order_test_attempts where attempt = 2),
  (select order_id::text from p2p_order_test_attempts where attempt = 1),
  'retrying an identical create request returns the original order'
);

select isnt(
  (select order_id::text from p2p_order_test_attempts where attempt = 3),
  (select order_id::text from p2p_order_test_attempts where attempt = 1),
  'the same key used by another user creates a separate order'
);

select is(
  (
    select count(*)::integer
    from public.orders o
    where o.buyer_id = '22222222-2222-4222-8222-222222222202'
      and o.ad_id in (select ad_id from p2p_order_test_ids)
  ),
  1,
  'an identical retry creates only one order for its user'
);

select is(
  (select a.remaining_quantity from public.ads a join p2p_order_test_ids ids on ids.ad_id = a.id),
  30::numeric,
  'distinct users each reserve inventory once'
);

select is(
  (
    select b.locked
    from public.balances b
    join p2p_order_test_ids ids on ids.asset_id = b.asset_id
    where b.user_id = '11111111-1111-4111-8111-111111111101'
  ),
  20::numeric,
  'distinct orders each lock seller escrow once'
);

select is(
  (
    select count(*)::integer
    from public.escrow_locks el
    join p2p_order_test_ids ids on ids.ad_id = (
      select o.ad_id from public.orders o where o.id = el.order_id
    )
  ),
  2,
  'each distinct order has one escrow lock'
);

select is(
  (
    select count(*)::integer
    from public.order_events oe
    join p2p_order_test_ids ids on ids.ad_id = (
      select o.ad_id from public.orders o where o.id = oe.order_id
    )
    where oe.event_type = 'ORDER_CREATED'
  ),
  2,
  'each distinct order emits one order-created event'
);

select is(
  (
    select count(*)::integer
    from public.notifications n
    where n.type = 'ORDER_CREATED'
      and n.data->>'order_id' in (
        select distinct order_id::text from p2p_order_test_attempts
      )
  ),
  2,
  'each distinct order sends one order-created notification'
);

select * from finish();

rollback;
