begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into products (id, category_id, name, slug, is_published, deleted_at) values
  ('deb10000-0000-0000-0000-000000000001', (select id from categories where slug = 'laptop'), 'Test mixed stock', 'test-finder-mixed', false, null),
  ('deb10000-0000-0000-0000-000000000002', (select id from categories where slug = 'laptop'), 'Test unpublished', 'test-finder-private', false, null),
  ('deb10000-0000-0000-0000-000000000003', (select id from categories where slug = 'laptop'), 'Test deleted', 'test-finder-deleted', false, now()),
  ('deb10000-0000-0000-0000-000000000004', (select id from categories where slug = 'dien-thoai'), 'Test other category', 'test-finder-other', false, null);

insert into product_use_cases (product_id, use_case)
select id, 'test-finder-need' from products where slug like 'test-finder-%';

insert into product_variants (id, product_id, sku, regular_price, sale_price, deleted_at) values
  ('deb20000-0000-0000-0000-000000000001', 'deb10000-0000-0000-0000-000000000001', 'TEST-FINDER-RESERVED', 100, null, null),
  ('deb20000-0000-0000-0000-000000000002', 'deb10000-0000-0000-0000-000000000001', 'TEST-FINDER-AVAILABLE', 700, 500, null),
  ('deb20000-0000-0000-0000-000000000003', 'deb10000-0000-0000-0000-000000000001', 'TEST-FINDER-DELETED-SKU', 50, null, now()),
  ('deb20000-0000-0000-0000-000000000004', 'deb10000-0000-0000-0000-000000000002', 'TEST-FINDER-PRIVATE', 10, null, null),
  ('deb20000-0000-0000-0000-000000000005', 'deb10000-0000-0000-0000-000000000003', 'TEST-FINDER-DELETED', 10, null, null),
  ('deb20000-0000-0000-0000-000000000006', 'deb10000-0000-0000-0000-000000000004', 'TEST-FINDER-OTHER', 10, null, null);

update products set is_published = true where slug in ('test-finder-mixed', 'test-finder-deleted', 'test-finder-other');

insert into inventory (variant_id, quantity, reserved_quantity)
select id, 1, case when sku = 'TEST-FINDER-RESERVED' then 1 else 0 end
from product_variants where sku like 'TEST-FINDER-%'
on conflict (variant_id) do update set quantity = excluded.quantity, reserved_quantity = excluded.reserved_quantity;

set local role anon;
select is((select count(*) from public.find_laptop_offers('test-finder-need', 499)), 0::bigint,
  'cheap reserved and deleted variants do not make a product eligible');
select is((select slug from public.find_laptop_offers('test-finder-need', 500)), 'test-finder-mixed',
  'only the published, undeleted laptop qualifies at the exact budget');
select is((select variant_id from public.find_laptop_offers('test-finder-need', 500)),
  'deb20000-0000-0000-0000-000000000002'::uuid, 'returns the purchasable variant ID');
select is((select sku from public.find_laptop_offers('test-finder-need', 500)), 'TEST-FINDER-AVAILABLE',
  'returns the SKU of the qualifying variant');
select is((select price from public.find_laptop_offers('test-finder-need', 500)), 500::numeric,
  'returns the effective sale price of that variant');
select is((select count(*) from public.find_laptop_offers('different-use-case', 500)), 0::bigint,
  'requires the requested use-case tag');
select is((select count(*) from public.find_laptop_offers('test-finder-need', 1000000001)), 0::bigint,
  'rejects a budget above the public service limit');
select ok((select count(*) <= 4 from public.find_laptop_offers('van-phong', 1000000000)),
  'shortlist output is bounded');

reset role;
select * from finish();
rollback;
