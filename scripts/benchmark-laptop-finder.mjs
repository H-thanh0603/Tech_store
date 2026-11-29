import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'

// Run against the local seeded integration stack. Both paths return the same
// shortlist so the comparison includes stock validation in the baseline.
const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321')
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
assert(['127.0.0.1', 'localhost'].includes(url.hostname), 'Use a local Supabase instance')
assert(key, 'Set NEXT_PUBLIC_SUPABASE_ANON_KEY for the local instance')

const budget = 100_000_000
const useCase = 'van-phong'
const samples = { baseline: [], finder: [] }
const requestCounts = {}

async function measure(path) {
  let requests = 0
  async function read(resource, params) {
    requests++
    const endpoint = new URL(`/rest/v1/${resource}`, url)
    endpoint.search = new URLSearchParams(params).toString()
    const response = await fetch(endpoint, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error(`${resource}: HTTP ${response.status}`)
    return response.json()
  }

  const start = performance.now()
  let offers
  if (path === 'finder') {
    offers = await read('rpc/find_laptop_offers', { p_use_case: useCase, p_budget: budget })
  } else {
    const products = await read('catalog_products', {
      select: 'id,slug',
      category_slug: 'eq.laptop',
      use_cases: `cs.{${useCase}}`,
      min_price: `lte.${budget}`,
      available_stock: 'gt.0',
    })
    offers = (await Promise.all(products.map(async (product) => {
      const [variants, stock] = await Promise.all([
        read('product_variants', {
          select: 'id,regular_price,sale_price',
          product_id: `eq.${product.id}`,
          is_active: 'eq.true',
          deleted_at: 'is.null',
        }),
        read('rpc/product_variant_availability', { p_product_id: product.id }),
      ])
      const ready = new Set(stock.filter((row) => row.available_stock > 0).map((row) => row.variant_id))
      const prices = variants.filter((row) => ready.has(row.id)).map((row) => row.sale_price ?? row.regular_price)
      const price = Math.min(...prices)
      return price <= budget ? { slug: product.slug, price } : null
    }))).filter(Boolean).sort((a, b) => a.price - b.price || a.slug.localeCompare(b.slug)).slice(0, 4)
  }
  const duration = performance.now() - start
  requestCounts[path] = requests
  return { duration, shortlist: offers.map(({ slug, price }) => ({ slug, price })) }
}

for (let i = 0; i < 55; i++) {
  const paths = i % 2 === 0 ? ['baseline', 'finder'] : ['finder', 'baseline']
  const a = await measure(paths[0])
  const b = await measure(paths[1])
  assert(a.shortlist.length > 0, 'Load the seeded office laptop catalog before measuring')
  assert.deepEqual(a.shortlist, b.shortlist)
  if (i >= 5) {
    samples[paths[0]].push(a.duration)
    samples[paths[1]].push(b.duration)
  }
}

for (const [path, times] of Object.entries(samples)) {
  times.sort((a, b) => a - b)
  console.log(JSON.stringify({
    path,
    requests: requestCounts[path],
    samples: times.length,
    p50Ms: Number(times[Math.ceil(times.length * 0.5) - 1].toFixed(2)),
    p95Ms: Number(times[Math.ceil(times.length * 0.95) - 1].toFixed(2)),
  }))
}
