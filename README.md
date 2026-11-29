# TechStore

Modern tech retail storefront: Next.js App Router (strict TypeScript), Tailwind CSS v4, Supabase Postgres (RLS + RPC). Guest cart/checkout, staff admin, SEO/security polish.

**Tìm laptop** tại `/laptop-finder` dùng nhu cầu, ngân sách VND và tồn kho theo biến thể để đưa người mua đến các mẫu phù hợp. [Đối chiếu thị trường và cách đo pilot](docs/PRODUCT_MARKET_BRIEF.md)

## Hosting

| Layer | Platform | Why |
|-------|----------|-----|
| **App** | **Vercel** | Hobby dành cho demo cá nhân. Thương mại yêu cầu Pro hoặc Enterprise. |
| **Database** | **Supabase** | Migrations dùng chung với Docker local. Chọn gói theo nhu cầu backup và tải. |

Details: [docs/ops/PLATFORM.md](docs/ops/PLATFORM.md) · Deploy: [docs/ops/DEPLOY.md](docs/ops/DEPLOY.md) · Runbook: [docs/ops/RUNBOOK.md](docs/ops/RUNBOOK.md) · Demo: [docs/ops/DEMO.md](docs/ops/DEMO.md)

Trước khi công khai build, xác minh quyền phân phối mã và thay thế hoặc loại khỏi build các ảnh demo chưa được cấp quyền. [Giấy phép và ảnh](docs/ops/LICENSES.md)

```
Browser → Vercel (Next.js)
              ↓
         Supabase Cloud (Postgres + RLS + RPC)
```

## Local setup

1. Dùng Node.js 22 như CI rồi chạy `npm ci`.
2. Tạo `.env.local` từ `.env.example` nếu chưa có.
3. Bật Docker → `npx supabase start` → điền API URL, anon key và service role key local vào `.env.local`. Stack local tự nạp dữ liệu demo.
4. `npm run admin:seed` — tạo tài khoản admin local, TOTP test và file secret bị git-ignore
5. `npm run dev` → http://localhost:3000

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Dev server |
| `npm run build` / `start` | Production build & serve |
| `npm run lint` / `type-check` | Static checks |
| `npm test -- --run` | Unit / component tests |
| `npm run test:e2e` | Playwright smoke |
| `supabase db reset` | Local DB + seed |
| `supabase test db` | pgTAP |

## Admin

- URL: `/admin/login` — đăng nhập bằng tài khoản Supabase Auth có dòng active trong `admin_users`
- MFA: mọi Admin/Manager/Staff phải xác minh TOTP (`AAL2`) trước khi vào admin
- Local: `npm run admin:seed` (mặc định `admin@techstore.local` / `techstore-admin-e2e`, override qua `ADMIN_E2E_EMAIL` / `ADMIN_E2E_PASSWORD`)
- Service role key never goes to the browser

## Quality gate

CI (`.github/workflows/ci.yml`):

- **app** — lint, type-check, unit tests, build, Playwright chromium
- **database** — Supabase start + pgTAP

Local full gate:

```bash
npm run lint && npm run type-check && npm test -- --run && supabase db reset && supabase test db && npm run build
```

## Milestone status

| Mốc | Trạng thái |
|-----|------------|
| M1 Foundation | Done |
| M2 Browse | Done |
| M3 Buy | Done |
| M4 Operate (admin) | Done |
| M5 Polish | Done |
| M6 Deployable | Docs, health check và Vercel config. Xem checklist live trước khi nhận đơn thật. |

## Project docs

- Báo cáo bàn giao, benchmark và giới hạn vận hành. [Bản dùng thử cho cửa hàng laptop](docs/PRODUCT_RELEASE_REPORT.md)
- Blueprint: `docs/Claude_Code_TechStore_Blueprint.md`
- Specs/plans: `docs/superpowers/`
- AI assistants (shopping + merchant, full commerce-agents scope, TS-only): `docs/ASSISTANT.md` · Skills: `skills/*` · Runtimes: web + `scripts/commerce-sdk/` + `scripts/mcp/` + `managed-agents/` · Plugin: `plugins/commerce-builder/` · Verify: `npm run agent:parity`
