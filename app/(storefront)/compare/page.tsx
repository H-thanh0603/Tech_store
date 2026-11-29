import { CompareClient } from '@/components/commerce/compare-client'
import { toAgentProductDetail } from '@/lib/agents/public-api'
import { parseCompareSlugs } from '@/lib/catalog/compare'
import { getProductBySlug } from '@/lib/catalog/queries'

export const metadata = {
  title: 'So sánh | TechStore',
  description: 'Đối chiếu thông số và giá của biến thể còn hàng cho tối đa 4 sản phẩm.',
}

export default async function ComparePage({ searchParams }: {
  searchParams: Promise<{ slugs?: string | string[] }>
}) {
  const { slugs: rawSlugs } = await searchParams
  const slugs = rawSlugs === undefined ? undefined : parseCompareSlugs(rawSlugs)
  const products = slugs
    ? (await Promise.all(slugs.map((slug) => getProductBySlug(slug)))).flatMap((product) => {
      if (!product) return []
      const { slug, name, brand, categoryName, url, images, variants, specs } = toAgentProductDetail(product)
      return [{ slug, name, brand, categoryName, url, images, variants, specs }]
    })
    : undefined

  return (
    <div className="container-store py-8 sm:py-10">
      <CompareClient key={slugs?.join(',') ?? (rawSlugs === undefined ? 'local' : 'invalid')} sharedSlugs={slugs} sharedProducts={products} />
    </div>
  )
}
