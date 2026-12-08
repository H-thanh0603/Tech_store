import { getServerEnv } from '@/lib/env/server'

/** Public site origin for SEO (sitemap, robots, canonical, OG). */
export function getSiteUrl(): string {
  const env = getServerEnv()
  const explicit = env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '')
  if (explicit) return explicit

  const vercel = env.VERCEL_URL?.replace(/\/$/, '')
  if (vercel) return vercel.startsWith('http') ? vercel : `https://${vercel}`

  return 'http://localhost:3000'
}
