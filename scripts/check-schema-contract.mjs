import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'

if (!process.env.NEXT_PUBLIC_SUPABASE_URL && existsSync('.env.local')) {
  loadEnvFile('.env.local')
}
if (!process.env.NEXT_PUBLIC_SUPABASE_URL && existsSync('.env.production.local')) {
  loadEnvFile('.env.production.local')
}

const required = [
  {
    resource: 'homepage_collections',
    params: { select: 'filters', limit: '0' },
    description: 'homepage collection filters',
  },
  {
    resource: 'public_product_reviews',
    params: { select: 'id,product_id,author_name,rating,title,body,created_at', limit: '0' },
    description: 'safe public review projection',
  },
  {
    resource: 'rpc/find_laptop_offers',
    params: { p_use_case: 'hoc-tap', p_budget: '1' },
    description: 'public laptop finder RPC',
  },
]

const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '')
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!baseUrl || !anonKey) {
  console.error('Schema contract check failed: missing Supabase URL or anon key')
  process.exit(1)
}

for (const check of required) {
  const url = new URL(`/rest/v1/${check.resource}`, `${baseUrl}/`)
  url.search = new URLSearchParams(check.params).toString()

  let response
  try {
    response = await fetch(url, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    })
  } catch {
    console.error(`Schema contract check failed for ${check.description}: endpoint unavailable`)
    process.exit(1)
  }

  if (!response.ok) {
    console.error(`Schema contract check failed for ${check.description} (HTTP ${response.status})`)
    process.exit(1)
  }
}

console.log('Schema contract check passed')
