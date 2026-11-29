import type { ProductDetail, ProductVariantData } from './types'

export type CompareProduct = Pick<ProductDetail, 'slug' | 'name' | 'categoryName' | 'images' | 'specs'> & {
  brand: ProductDetail['brandName'];
  url: string;
  variants: Pick<ProductVariantData, 'sku' | 'attributes' | 'price' | 'inStock'>[];
}

const MAX_SLUGS = 4
const MAX_SLUG_LENGTH = 160

export function isCompareSlug(slug: string): boolean {
  // CSV imports allow case and other URL-segment characters beyond the admin form's slug pattern.
  return slug.length > 0 && slug.length <= MAX_SLUG_LENGTH &&
    slug !== '.' && slug !== '..' && !/[,/?#\\\p{Cc}]/u.test(slug)
}

export function parseCompareSlugs(raw: string | string[] | undefined): string[] | null {
  if (typeof raw !== 'string' || raw.length > MAX_SLUGS * (MAX_SLUG_LENGTH + 1) - 1) return null
  const entries = raw.split(',').map((slug) => slug.trim())
  if (entries.length > MAX_SLUGS || !entries.every(isCompareSlug)) return null
  return [...new Set(entries)]
}

export function compareHref(slugs: readonly string[]): string {
  return `/compare?${new URLSearchParams({ slugs: slugs.join(',') })}`
}

export function lowestAvailableOffer(variants: CompareProduct['variants']) {
  let offer: CompareProduct['variants'][number] | undefined
  for (const variant of variants) {
    if (!variant.inStock || !Number.isSafeInteger(variant.price) || variant.price < 0) continue
    if (!offer || variant.price < offer.price) offer = variant
  }
  return offer
}

function normalize(value: string) {
  return value.trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('vi')
}

export function compareSpecRows(products: readonly (CompareProduct | undefined)[]) {
  const rows = new Map<string, { group: string; label: string; values: (string | null)[] }>()
  products.forEach((product, index) => {
    for (const { group, label, value } of product?.specs ?? []) {
      if (!label.trim() || !value.trim()) continue
      const key = JSON.stringify([normalize(group), normalize(label)])
      let row = rows.get(key)
      if (!row) {
        row = { group, label, values: products.map(() => null) }
        rows.set(key, row)
      }
      row.values[index] ??= value
    }
  })
  return Array.from(rows, ([key, row]) => ({
    ...row,
    key,
    differs: new Set(row.values.flatMap((value) => value === null ? [] : [normalize(value)])).size > 1,
  }))
}
