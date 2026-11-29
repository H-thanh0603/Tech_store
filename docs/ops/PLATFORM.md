# Hosting decision: Vercel vs Render

## Recommendation for TechStore

**Use Vercel for the Next.js app and Supabase for the database.** Vercel Hobby is for personal or non-commercial use. Commercial use on Vercel requires Pro or Enterprise. [Vercel Fair Use](https://vercel.com/docs/limits/fair-use-guidelines#commercial-usage)

```
Browser → Vercel (Next.js App Router)
              ↓ anon key / service role (server only)
         Supabase Cloud (Postgres + RLS + RPC)
```

## Comparison

| Criterion | Vercel | Render |
|-----------|--------|--------|
| Next.js App Router | Native, zero-config | Node web service / Docker; more setup |
| Next.js Proxy | Integrated | Works when self-hosting the Next.js server |
| `next/image` | Optimized on platform | Self-host or disable optimisations |
| Preview deploys | Automatic per PR | Manual / extra service |
| Personal demo | Hobby + GitHub import | Free web services sleep (cold start) |

## When Render would make sense later

- Long-running worker (queue consumer, PDF job)
- Non-Next API in Docker
- Need always-on process that is not serverless-friendly

For a pure Next.js storefront + admin demo, Render adds cold starts and image config without benefit.

## Supabase (not optional in this architecture)

Local Docker Supabase is for development. Production and demo cloud projects receive the same migrations under `supabase/migrations/`. Production uses merchant catalog data and a separate project. See [deployment steps](DEPLOY.md) for configuration and checks.
