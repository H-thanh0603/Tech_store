-- Adversarial pgTAP invariants for the Order x Payment x Inventory x Coupon ledger
-- (202609230011_order_ledger_invariants.sql + specs/order_ledger.tla).

begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

-- Shared fixture product + variant + stock = 5
insert into products (id, category_id, brand_id, name, slug, description, is_published, is_archived)
values (
  'd1000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  null,
  'Ledger Invariant Laptop',
  'ledger-invariant-laptop',
  'fixture',
  false,
  false
) on conflict (id) do nothing;

insert into product_variants (id, product_id, sku, attributes, regular_price, is_active)
values (
  'd1000000-0000-0000-0000-000000000011',
  'd1000000-0000-0000-0000-000000000001',
  'LEDGER-1',
  '{}'::jsonb,
  1000000,
  true
) on conflict (id) do nothing;

update products set is_published = true where id = 'd1000000-0000-0000-0000-000000000001';

insert into inventory (variant_id, quantity)
values ('d1000000-0000-0000-0000-000000000011', 5)
on conflict (variant_id) do update set quantity = 5, reserved_quantity = 0;

-- 1) Paid VNPay order clears inventory_reservations.expires_at (no 24h drop-off)
insert into orders (
  id, order_code, idempotency_key, access_token_hash,
  customer_name, customer_phone, address_snapshot,
  payment_method, payment_status, order_status, transfer_expires_at,
  subtotal, discount_total, shipping_total, total
) values (
  'd1000000-0000-0000-0000-000000000101',
  'TS-INV-PAID24H',
  'd1000000-0000-4000-8000-000000000101',
  repeat('1', 64),
  'Paid Holder', '0904000001', '{}'::jsonb,
  'vnpay', 'pending', 'awaiting_payment', now() + interval '1 hour',
  2000000, 0, 0, 2000000
);

insert into order_items (order_id, variant_id, product_name, sku, unit_price, quantity, line_total)
values (
  'd1000000-0000-0000-0000-000000000101',
  'd1000000-0000-0000-0000-000000000011',
  'Ledger Invariant Laptop', 'LEDGER-1', 1000000, 2, 2000000
);

insert into inventory_reservations (order_id, variant_id, quantity, expires_at)
values (
  'd1000000-0000-0000-0000-000000000101',
  'd1000000-0000-0000-0000-000000000011',
  2,
  now() + interval '1 hour'
);

select is(
  order_mark_paid_by_gateway('TS-INV-PAID24H', 'VNP-INV-1', 200000000)->>'code',
  'OK',
  'gateway settlement succeeds'
);

select is(
  (select expires_at from inventory_reservations where order_id = 'd1000000-0000-0000-0000-000000000101'),
  null::timestamptz,
  'paid order clears inventory_reservations.expires_at so hold never drops after 24h'
);

select is(
  available_variant_stock('d1000000-0000-0000-0000-000000000011'),
  3,
  'available stock remains reserved (5 - 2 = 3)'
);

-- 2) Admin mark_paid rejects cancelled orders and records paid_at on active orders
insert into orders (
  id, order_code, idempotency_key, access_token_hash,
  customer_name, customer_phone, address_snapshot,
  payment_method, payment_status, order_status,
  subtotal, discount_total, shipping_total, total
) values (
  'd1000000-0000-0000-0000-000000000102',
  'TS-INV-CANCELLED',
  'd1000000-0000-4000-8000-000000000102',
  repeat('2', 64),
  'Cancelled User', '0904000002', '{}'::jsonb,
  'cod', 'pending', 'cancelled',
  1000000, 0, 0, 1000000
);

select is(
  admin_update_order('TS-INV-CANCELLED', null, 'paid', null, 'tap')->>'code',
  'INVALID_PAYMENT',
  'admin cannot mark a cancelled order paid'
);

-- 3) Return approval on a 'shipping' order releases reservation WITHOUT phantom restock
insert into orders (
  id, order_code, idempotency_key, access_token_hash,
  customer_name, customer_phone, address_snapshot,
  payment_method, payment_status, order_status,
  subtotal, discount_total, shipping_total, total
) values (
  'd1000000-0000-0000-0000-000000000103',
  'TS-INV-SHIPRET',
  'd1000000-0000-4000-8000-000000000103',
  repeat('3', 64),
  'Shipping Returner', '0904000003', '{}'::jsonb,
  'cod', 'pending', 'shipping',
  1000000, 0, 0, 1000000
);

insert into order_items (order_id, variant_id, product_name, sku, unit_price, quantity, line_total)
values (
  'd1000000-0000-0000-0000-000000000103',
  'd1000000-0000-0000-0000-000000000011',
  'Ledger Invariant Laptop', 'LEDGER-1', 1000000, 1, 1000000
);

insert into inventory_reservations (order_id, variant_id, quantity, expires_at)
values (
  'd1000000-0000-0000-0000-000000000103',
  'd1000000-0000-0000-0000-000000000011',
  1,
  null
);

select is(
  request_order_return('TS-INV-SHIPRET', repeat('3', 64), '0904000003', 'changed_mind')->>'code',
  'OK',
  'shipping order can request return'
);

-- Reject out-of-bounds refund_amount in SQL
select is(
  admin_decide_return(
    (select id from order_returns where order_id = 'd1000000-0000-0000-0000-000000000103'),
    true, 'over-refund', 9999999, 'tap', true
  )->>'code',
  'VALIDATION_ERROR',
  'admin_decide_return rejects refund_amount exceeding order total'
);

select is(
  admin_decide_return(
    (select id from order_returns where order_id = 'd1000000-0000-0000-0000-000000000103'),
    true, 'approved from shipping', 0, 'tap', true
  )->>'code',
  'OK',
  'approving return from shipping succeeds'
);

select is(
  (select quantity from inventory where variant_id = 'd1000000-0000-0000-0000-000000000011'),
  5,
  'shipping return does NOT create phantom on-hand stock (stays 5, not 6)'
);

select is(
  (select count(*)::integer from inventory_reservations
   where order_id = 'd1000000-0000-0000-0000-000000000103' and released_at is null),
  0,
  'shipping return releases active inventory reservation'
);

-- 4) VNPay late-payment reopen re-creates active reservation and completion deducts stock
insert into orders (
  id, order_code, idempotency_key, access_token_hash,
  customer_name, customer_phone, address_snapshot,
  payment_method, payment_status, order_status, transfer_expires_at,
  subtotal, discount_total, shipping_total, total
) values (
  'd1000000-0000-0000-0000-000000000104',
  'TS-INV-REOPEN',
  'd1000000-0000-4000-8000-000000000104',
  repeat('4', 64),
  'Late Reopen', '0904000004', '{}'::jsonb,
  'vnpay', 'expired', 'expired', now() - interval '1 hour',
  1000000, 0, 0, 1000000
);

insert into order_items (order_id, variant_id, product_name, sku, unit_price, quantity, line_total)
values (
  'd1000000-0000-0000-0000-000000000104',
  'd1000000-0000-0000-0000-000000000011',
  'Ledger Invariant Laptop', 'LEDGER-1', 1000000, 1, 1000000
);

select is(
  order_mark_paid_by_gateway('TS-INV-REOPEN', 'VNP-REOPEN-1', 100000000)->>'code',
  'REOPENED',
  'swept VNPay order reopens when stock is available'
);

select is(
  (select count(*)::integer from inventory_reservations
   where order_id = 'd1000000-0000-0000-0000-000000000104'
     and released_at is null and expires_at is null),
  1,
  'reopened order re-acquires non-expiring inventory reservation'
);

select is(
  available_variant_stock('d1000000-0000-0000-0000-000000000011'),
  2,
  'reopened reservation reduces available stock (5 - 2 - 1 = 2)'
);

-- Advance reopened order through packing -> shipping -> completed and verify stock deducts to 4
select ok(
  (admin_update_order('TS-INV-REOPEN', 'packing', null, null, 'tap')->>'code') = 'OK'
  and (admin_update_order('TS-INV-REOPEN', 'shipping', null, null, 'tap')->>'code') = 'OK'
  and (admin_update_order('TS-INV-REOPEN', 'completed', null, null, 'tap')->>'code') = 'OK',
  'reopened order advances cleanly to completed'
);

select is(
  (select quantity from inventory where variant_id = 'd1000000-0000-0000-0000-000000000011'),
  4,
  'completing reopened order deducts on-hand inventory (5 -> 4)'
);

-- 5) order_track never expires an already-confirmed bank_transfer order past transfer_expires_at
insert into orders (
  id, order_code, idempotency_key, access_token_hash,
  customer_name, customer_phone, address_snapshot,
  payment_method, payment_status, order_status, transfer_expires_at,
  subtotal, discount_total, shipping_total, total
) values (
  'd1000000-0000-0000-0000-000000000105',
  'TS-INV-CONFIRMED',
  'd1000000-0000-4000-8000-000000000105',
  repeat('5', 64),
  'Confirmed User', '0904000005', '{}'::jsonb,
  'bank_transfer', 'pending', 'confirmed', now() - interval '2 hours',
  1000000, 0, 0, 1000000
);

select is(
  order_track('TS-INV-CONFIRMED', '0904000005', repeat('e', 64), repeat('f', 64))->>'orderStatus',
  'confirmed',
  'order_track does not overwrite confirmed order to expired'
);

select * from finish();
rollback;
