'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState, useSyncExternalStore } from 'react'

import { compareHref, compareSpecRows, isCompareSlug, lowestAvailableOffer, type CompareProduct } from '@/lib/catalog/compare'
import { clearCompare, getCompareSnapshot, getServerListSnapshot, subscribeLists, toggleCompare } from '@/lib/customer/local-lists'
import { formatPrice } from '@/lib/format'

const buttonClass = 'inline-flex min-h-11 items-center justify-center rounded-(--radius-md) border border-border px-4 text-(length:--text-sm) font-semibold hover:border-brand hover:text-brand'
const rowHeadingClass = 'sticky left-0 z-10 w-28 px-3 py-3 font-medium text-fg sm:w-36 sm:px-4'
const cellClass = 'min-w-40 border-l border-border px-3 py-3 sm:min-w-48 sm:px-4'

type Column = { key: string; name: string; product?: CompareProduct; remove?: () => void }
type LocalResult = { key: string; products: CompareProduct[] } | { key: string; failed: true }
const subscribeNothing = () => () => {}

async function loadLocalProducts(query: string, signal: AbortSignal): Promise<CompareProduct[]> {
  const slugs = query.split(',')
  const options = { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]), cache: 'no-store' as const }
  // The existing batch API lowercases slugs, so preserve case via exact detail lookups for older CSV imports.
  if (slugs.length > 1 && query === query.toLowerCase()) {
    const response = await fetch(`/api/v1/agents/compare?${new URLSearchParams({ slugs: query })}`, options)
    if (response.status === 404) return []
    if (!response.ok) throw new Error('Comparison catalog is unavailable')
    return ((await response.json()) as { products: CompareProduct[] }).products
  }
  const products = await Promise.all(slugs.map(async (slug) => {
    const response = await fetch(`/api/v1/agents/products/${encodeURIComponent(slug)}`, options)
    if (response.status === 404) return null
    if (!response.ok) throw new Error('Comparison catalog is unavailable')
    return ((await response.json()) as { product: CompareProduct }).product
  }))
  return products.filter((product) => product !== null)
}

function ShareComparison({ slugs }: { slugs: string[] }) {
  const [status, setStatus] = useState<{ copied?: true; url?: string }>({})

  async function share() {
    const url = new URL(compareHref(slugs), window.location.origin).href
    try {
      await navigator.clipboard.writeText(url)
      setStatus({ copied: true })
    } catch {
      setStatus({ url })
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={buttonClass} onClick={share}>Sao chép liên kết</button>
      <span role="status" className="text-(length:--text-sm) text-fg-muted">
        {status.copied ? 'Đã sao chép liên kết.' : status.url ? 'Chọn và sao chép liên kết bên dưới.' : ''}
      </span>
      {status.url ? (
        <input aria-label="Liên kết so sánh" className="min-h-11 w-full rounded-(--radius-md) border border-border px-3" value={status.url} readOnly onFocus={(event) => event.target.select()} />
      ) : null}
    </div>
  )
}

function productImage(product: CompareProduct) {
  const image = product.images[0]
  if (!image) return null
  const url = new URL(image.url)
  return url.origin === new URL(product.url).origin ? `${url.pathname}${url.search}` : image.url
}

function CompareMatrix({ columns, catalogPending }: { columns: Column[]; catalogPending: boolean }) {
  const [differencesOnly, setDifferencesOnly] = useState(false)
  const offers = columns.map(({ product }) => product && lowestAvailableOffer(product.variants))
  const rows = compareSpecRows(columns.map(({ product }) => product))
  const visibleRows = differencesOnly ? rows.filter((row) => row.differs) : rows
  const comparable = columns.filter(({ product }) => product).length > 1

  return (
    <>
      {comparable && rows.length > 0 ? (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-(length:--text-sm) font-medium">
          <input type="checkbox" checked={differencesOnly} onChange={(event) => setDifferencesOnly(event.target.checked)} className="size-4 accent-brand" />
          Chỉ hiện thông số khác biệt
        </label>
      ) : null}
      <div aria-label="Bảng so sánh sản phẩm" role="region" tabIndex={0} className="overflow-x-auto rounded-(--radius-lg) border border-border bg-bg-elevated focus-visible:outline-2 focus-visible:outline-brand">
        <table className="w-full table-fixed border-separate border-spacing-0 text-left text-(length:--text-sm)" style={{ minWidth: `${7 + columns.length * 10}rem` }}>
          <caption className="sr-only">Giá, tình trạng hàng và thông số của sản phẩm đã chọn</caption>
          <thead>
            <tr>
              <th scope="col" className={`${rowHeadingClass} bg-bg-elevated align-top`}>Sản phẩm</th>
              {columns.map(({ key, name, product, remove }, index) => {
                const image = product ? productImage(product) : null
                const offer = offers[index]
                return (
                  <th key={key} scope="col" className={`${cellClass} align-top`}>
                    {product ? (
                      <Link
                        href={`/products/${encodeURIComponent(product.slug)}${offer ? `?${new URLSearchParams({ sku: offer.sku })}` : ''}`}
                        className="group flex flex-col gap-2 hover:text-brand"
                      >
                        {image ? (
                          <div className="relative aspect-[4/3] overflow-hidden rounded-(--radius-md) bg-surface-muted">
                            <Image src={image} alt="" fill sizes="(min-width: 768px) 240px, 160px" className="object-contain" />
                          </div>
                        ) : null}
                        <span className="break-words font-semibold group-hover:underline">{name}</span>
                      </Link>
                    ) : (
                      <>
                        <span className="break-words font-semibold">{name}</span>
                        {catalogPending ? null : <p className="mt-2 font-normal text-fg-muted">Sản phẩm không còn hiển thị.</p>}
                      </>
                    )}
                    {remove ? (
                      <button type="button" aria-label={`Bỏ so sánh ${name}`} onClick={remove} className="min-h-11 text-(length:--text-xs) font-medium text-fg-muted hover:text-brand">Bỏ so sánh</button>
                    ) : null}
                  </th>
                )
              })}
            </tr>
          </thead>
          {catalogPending ? null : <tbody>
            <tr>
              <th scope="row" className={`${rowHeadingClass} border-t border-border bg-bg-elevated`}>Giá từ biến thể còn hàng</th>
              {columns.map(({ key, product }, index) => {
                const offer = offers[index]
                const attributes = offer && Object.values(offer.attributes).join(' · ')
                return (
                  <td key={key} className={`${cellClass} border-t border-border align-top`}>
                    {offer ? (
                      <><p className="font-semibold tabular-nums text-brand">{formatPrice(offer.price)}</p><p className="mt-1 text-(length:--text-xs) text-fg-muted">{attributes || offer.sku}</p></>
                    ) : product ? 'Chưa có biến thể có thể mua' : '—'}
                  </td>
                )
              })}
            </tr>
            <tr>
              <th scope="row" className={`${rowHeadingClass} border-t border-border bg-bg-elevated`}>Hãng và danh mục</th>
              {columns.map(({ key, product }) => (
                <td key={key} className={`${cellClass} border-t border-border align-top text-fg-muted`}>
                  {product ? [product.brand, product.categoryName].filter(Boolean).join(' · ') || '—' : '—'}
                </td>
              ))}
            </tr>
            {visibleRows.map((row) => (
              <tr key={row.key} className={row.differs ? 'bg-brand-soft' : ''}>
                <th scope="row" className={`${rowHeadingClass} border-t border-border align-top ${row.differs ? 'bg-brand-soft' : 'bg-bg-elevated'}`}>
                  {row.label}
                  {row.group ? <span className="block text-(length:--text-xs) text-fg-muted">{row.group}</span> : null}
                  {row.differs ? <span className="sr-only"> (Khác biệt)</span> : null}
                </th>
                {columns.map(({ key }, index) => (
                  <td key={key} className={`${cellClass} border-t border-border align-top`}>{row.values[index] ?? 'Chưa có dữ liệu'}</td>
                ))}
              </tr>
            ))}
          </tbody>}
        </table>
      </div>
      {!catalogPending && visibleRows.length === 0 ? (
        <p role="status" className="text-(length:--text-sm) text-fg-muted">
          {differencesOnly ? 'Các thông số đã công bố chung chưa cho thấy khác biệt.' : 'Chưa có thông số được công bố cho các sản phẩm này.'}
        </p>
      ) : null}
    </>
  )
}

export function CompareClient({ sharedSlugs, sharedProducts }: {
  sharedSlugs?: string[] | null; sharedProducts?: CompareProduct[]
}) {
  const local = sharedSlugs === undefined
  const items = useSyncExternalStore(local ? subscribeLists : subscribeNothing, local ? getCompareSnapshot : getServerListSnapshot, getServerListSnapshot)
  const [result, setResult] = useState<LocalResult>()
  const [attempt, setAttempt] = useState(0)
  const savedSlugs = local ? items.slice(0, 4).map(({ slug }) => slug.trim()) : []
  const query = [...new Set(savedSlugs.filter(isCompareSlug))].join(',')
  const [previousQuery, setPreviousQuery] = useState(query)
  if (query !== previousQuery) {
    setPreviousQuery(query)
    setResult(undefined)
  }
  const requestKey = `${query}:${attempt}`

  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    void loadLocalProducts(query, controller.signal).then(
      (products) => { if (!controller.signal.aborted) setResult({ key: requestKey, products }) },
      () => { if (!controller.signal.aborted) setResult({ key: requestKey, failed: true }) },
    )
    return () => controller.abort()
  }, [query, requestKey])

  const currentResult = result?.key === requestKey ? result : undefined
  const failed = Boolean(currentResult && 'failed' in currentResult)
  const loading = Boolean(query && !currentResult)
  const products = sharedProducts ?? (currentResult && 'products' in currentResult ? currentResult.products : [])
  const bySlug = new Map(products.map((product) => [product.slug, product]))
  const columns: Column[] = local
    ? items.slice(0, 4).map((item) => {
      const product = bySlug.get(item.slug.trim())
      return { key: item.id, name: product?.name ?? item.name, product, remove: () => toggleCompare(item) }
    })
    : (sharedSlugs ?? []).map((slug) => {
      const product = bySlug.get(slug)
      return { key: slug, name: product?.name ?? slug, product }
    })
  const shareableSlugs = products.map(({ slug }) => slug)

  return (
    <section aria-labelledby="compare-heading" className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 id="compare-heading" className="text-(length:--text-3xl) font-semibold tracking-tight">So sánh sản phẩm</h1>
          <p className="mt-1 text-(length:--text-sm) text-fg-muted">Đối chiếu thông số và giá còn hàng của tối đa 4 sản phẩm.</p>
        </div>
        <Link href={local ? '/products' : '/compare'} className={buttonClass}>{local ? 'Chọn sản phẩm' : 'Danh sách đã lưu'}</Link>
      </div>
      {shareableSlugs.length > 1 || (local && items.length > 0) ? (
        <div className="flex flex-wrap items-start gap-2">
          {shareableSlugs.length > 1 ? <ShareComparison key={shareableSlugs.join(',')} slugs={shareableSlugs} /> : null}
          {local && items.length > 0 ? <button type="button" onClick={clearCompare} className={buttonClass}>Xóa tất cả</button> : null}
        </div>
      ) : null}
      {sharedSlugs === null ? (
        <p role="alert" className="rounded-(--radius-lg) border border-border p-5">Liên kết so sánh không hợp lệ.</p>
      ) : columns.length === 0 ? (
        <div className="rounded-(--radius-lg) border border-dashed border-border-strong px-6 py-12 text-center">
          <p className="font-semibold">Chưa chọn sản phẩm để so sánh</p>
          <p className="mt-1 text-(length:--text-sm) text-fg-muted">Bấm nút So sánh trên sản phẩm để thêm vào danh sách.</p>
        </div>
      ) : null}
      {loading ? (
        <p role="status" className="rounded-(--radius-lg) border border-border p-5">Đang tải giá và thông số…</p>
      ) : failed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-(--radius-lg) border border-border p-5">
          <p role="alert">Chưa tải được dữ liệu so sánh.</p>
          <button type="button" className={buttonClass} onClick={() => setAttempt((value) => value + 1)}>Thử lại</button>
        </div>
      ) : null}
      {columns.length > 0 ? (
        <CompareMatrix key={columns.map(({ key }) => key).join(',')} columns={columns} catalogPending={loading || failed} />
      ) : null}
    </section>
  )
}
