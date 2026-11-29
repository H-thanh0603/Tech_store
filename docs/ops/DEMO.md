# Demo script (launch-ready)

Use this for private walkthroughs on local or staging with data and assets cleared for that environment. [Asset inventory](LICENSES.md)

## Accounts & secrets

| What | Where |
|------|--------|
| Staff admin | `/admin/login` — Staff Account riêng + ứng dụng TOTP |
| Guest shopper | No account — cart/checkout cookies |
| Supabase Studio | dashboard for “back office” data proof |

Không chia sẻ một tài khoản chung; mỗi evaluator cần Staff Account riêng hoặc người vận hành tự nhập TOTP.

## Seed highlights (`supabase/seed.sql`)

After seed you should see:

- Categories: Laptop, Điện thoại, Phụ kiện
- Products: MacBook Air M3, Dell XPS 13, Galaxy S24 Ultra, Buds3 Pro, …
- Coupons (if seed includes them): check `coupons` table — e.g. percentage/fixed demo codes from M3 seed
- Inventory with at least one low-stock / OOS edge case

List coupon codes from Studio if you forget:

```sql
select code, discount_type, discount_value, is_active from coupons order by code;
```

## 10-minute walkthrough

1. **Browse** — `/` → `/products` → filter/sort → open MacBook.
2. **Find a laptop** — open `/laptop-finder`, choose a goal and budget, inspect the price for the recommended variant, then open a result.
3. **Buy** — inspect variants, add to cart, adjust quantity and optionally apply a coupon. Complete a test COD order with guest details.
4. **Track and operate** — find the order by code and phone at `/track-order`. Sign in with TOTP, inspect the dashboard and order, and check catalog updates in the storefront.
5. **Verify site** — check `/sitemap.xml`, `/robots.txt`, product `application/ld+json` and `/api/health`.

## Talking points (architecture)

- Guest cart/order tokens hashed; raw tokens only in httpOnly cookies.  
- Order totals and stock reservation run in Postgres RPCs (atomic).  
- Admin catalog uses **service role server-side only**; storefront uses **anon + RLS**.  
- Deploy: Vercel + Supabase. See the separate [commercial deployment checklist](DEPLOY.md).

## Reset demo data

See [RUNBOOK.md](RUNBOOK.md) for development and staging data recovery.
