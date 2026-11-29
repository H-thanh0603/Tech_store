import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

import { LaptopFinderForm } from '@/components/commerce/laptop-finder-form'
import { Price } from '@/components/ui/price'
import { compareHref, isCompareSlug } from '@/lib/catalog/compare'
import { parseLaptopFinder } from '@/lib/catalog/laptop-finder'
import type { RawSearchParams } from '@/lib/catalog/search-params'
import { formatPrice } from '@/lib/format'
import { getSupabaseServerClient } from '@/lib/supabase/server'

type LaptopOffer = {
  slug: string
  name: string
  image_url: string | null
  image_alt: string | null
  variant_id: string
  sku: string
  price: number
}

export const metadata: Metadata = {
  title: 'Tìm laptop theo nhu cầu',
  description: 'Chọn nhu cầu và ngân sách để xem phiên bản laptop còn hàng tại TechStore.',
  alternates: { canonical: '/laptop-finder' },
}

export default async function LaptopFinderPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const params = await searchParams
  const input = parseLaptopFinder(params)
  const hasInput = params.useCase !== undefined || params.budget !== undefined
  const result = input
    ? await getSupabaseServerClient().rpc('find_laptop_offers', {
      p_use_case: input.useCase.slug,
      p_budget: input.budget,
    })
    : null
  if (result?.error) console.warn('[laptop-finder] offer query failed', { code: result.error.code })
  const offers = Array.isArray(result?.data) ? result.data as LaptopOffer[] : []
  const comparableSlugs = offers.map((offer) => offer.slug).filter(isCompareSlug)

  return (
    <div className="container-store space-y-9 py-8 sm:py-12">
      <Link href="/products?category=laptop" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">
        ← Danh mục laptop
      </Link>
      <section className="grid gap-7 rounded-3xl border border-border bg-brand-soft p-5 sm:p-9 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-center">
        <div className="max-w-xl">
          <h1 className="text-balance text-4xl font-bold tracking-tight text-fg sm:text-5xl">
            Tìm laptop theo nhu cầu
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-fg-muted">
            Chọn việc bạn cần làm và số tiền tối đa. TechStore tìm tối đa 4 mẫu có phiên bản còn hàng trong ngân sách.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg-elevated p-4 shadow-(--shadow-sm) sm:p-6">
          {hasInput && !input ? (
            <p role="alert" className="mb-4 text-sm text-danger">
              Chọn nhu cầu và nhập ngân sách từ 1 ₫ đến 1 tỷ ₫.
            </p>
          ) : null}
          <LaptopFinderForm key={`${input?.useCase.slug}-${input?.budget}`} useCase={input?.useCase.slug} budget={input?.budget} />
        </div>
      </section>
      {input ? (
        <section aria-labelledby="finder-results" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="finder-results" className="text-2xl font-bold">Máy phù hợp</h2>
              <p className="mt-1 text-sm text-fg-muted">
                {input.useCase.label} · Tối đa {formatPrice(input.budget)}
              </p>
            </div>
            {comparableSlugs.length > 1 ? (
              <Link href={compareHref(comparableSlugs)} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border border-border bg-bg-elevated px-4 text-sm font-semibold text-brand hover:border-brand">
                So sánh {comparableSlugs.length} mẫu
              </Link>
            ) : null}
          </div>
          {result?.error || offers.length === 0 ? (
            <div className="space-y-2 rounded-2xl border border-border bg-bg-elevated p-5">
              <p className="font-semibold">
                {result?.error ? 'Chưa kiểm tra được giá và tồn kho' : 'Chưa có máy còn hàng phù hợp ngân sách'}
              </p>
              <p className="text-sm text-fg-muted">
                {result?.error ? 'Gửi lại bộ lọc để thử lại.' : 'Thử đổi nhu cầu hoặc chỉnh ngân sách. Bạn cũng có thể xem toàn bộ laptop.'}
              </p>
              <Link href="/products?category=laptop" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">Xem danh mục laptop</Link>
            </div>
          ) : (
            <>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {offers.map((offer) => (
                  <li key={offer.slug} className="flex min-w-0 flex-col rounded-2xl border border-border bg-bg-elevated p-4 shadow-(--shadow-sm)">
                    {offer.image_url ? (
                      <div className="relative mb-4 aspect-[4/3] overflow-hidden rounded-xl bg-white">
                        <Image src={offer.image_url} alt={offer.image_alt ?? offer.name} fill sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 90vw" className="object-contain p-3" />
                      </div>
                    ) : null}
                    <p className="text-xs font-semibold text-brand">Còn hàng · {input.useCase.label}</p>
                    <h3 className="mt-2 break-words font-semibold">{offer.name}</h3>
                    <p className="mb-3 mt-1 break-words text-xs text-fg-muted">Phiên bản {offer.sku}</p>
                    <div className="mt-auto space-y-3">
                      <Price amount={offer.price} />
                      <Link
                        href={`/products/${encodeURIComponent(offer.slug)}?variant=${offer.variant_id}`}
                        prefetch={false}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border px-2 text-center text-sm font-semibold text-brand hover:border-brand"
                      >
                        Xem phiên bản này
                        <span className="sr-only"> của {offer.name}</span>
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-fg-muted">
                Xếp theo giá phiên bản còn hàng, từ thấp đến cao. Giá thiết bị chưa gồm phí giao hàng.
              </p>
            </>
          )}
        </section>
      ) : null}
    </div>
  )
}
