-- Evaluate price and availability on the same active variant. The public
-- catalog view supplies publication, deletion and category visibility rules.
create function public.find_laptop_offers(p_use_case text, p_budget integer)
returns table (
  slug text,
  name text,
  image_url text,
  image_alt text,
  variant_id uuid,
  sku text,
  price numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.slug, p.name, p.image_url, p.image_alt,
         offer.id, offer.sku, offer.price
  from public.catalog_products p
  cross join lateral (
    select v.id, v.sku, coalesce(v.sale_price, v.regular_price) as price
    from public.product_variants v
    where v.product_id = p.id
      and v.is_active
      and v.deleted_at is null
      and coalesce(v.sale_price, v.regular_price) <= p_budget
      and public.available_variant_stock(v.id) > 0
    order by price, v.id
    limit 1
  ) offer
  where p.category_slug = 'laptop'
    and p_budget between 1 and 1000000000
    and p.min_price <= p_budget
    and p.use_cases @> array[p_use_case]
  order by offer.price, p.slug
  limit 4;
$$;

revoke all on function public.find_laptop_offers(text, integer) from public;
grant execute on function public.find_laptop_offers(text, integer) to anon, authenticated;
