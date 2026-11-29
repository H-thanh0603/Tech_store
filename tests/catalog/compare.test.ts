import { describe, expect, it } from 'vitest'

import { compareHref, compareSpecRows, lowestAvailableOffer, parseCompareSlugs, type CompareProduct } from '@/lib/catalog/compare'

function variant(sku: string, price: number, inStock: boolean) {
  return { sku, price, inStock, regularPrice: price, salePrice: null, hasDiscount: false, attributes: {} }
}

function product(slug: string, specs: CompareProduct['specs']): CompareProduct {
  return { slug, name: slug, url: `https://example.com/products/${slug}`, brand: null, categoryName: 'Laptop', images: [], variants: [], specs }
}

describe('catalog comparison', () => {
  it('bounds and validates share parameters while retaining requested order', () => {
    const raw = new URL(compareHref(['second', 'first', 'second']), 'https://example.com').searchParams.get('slugs')
    expect(parseCompareSlugs(raw ?? undefined)).toEqual(['second', 'first'])
    expect(parseCompareSlugs(['first', 'second'])).toBeNull()
    expect(parseCompareSlugs('first,../../admin')).toBeNull()
    expect(parseCompareSlugs('first,')).toBeNull()
    expect(parseCompareSlugs('first,second,third,fourth,fifth')).toBeNull()
    expect(parseCompareSlugs('ABC_2026,Điện thoại')).toEqual(['ABC_2026', 'Điện thoại'])
    expect(parseCompareSlugs('a'.repeat(160))).toEqual(['a'.repeat(160)])
    expect(parseCompareSlugs('a'.repeat(161))).toBeNull()
  })

  it('quotes only an available variant even when an out-of-stock one is cheaper', () => {
    expect(lowestAvailableOffer([
      variant('gone', 6_000_000, false),
      variant('available', 10_000_000, true),
      variant('upgrade', 12_000_000, true),
    ])?.sku).toBe('available')
    expect(lowestAvailableOffer([variant('gone', 6_000_000, false)])).toBeUndefined()
  })

  it('aligns equal labels by group and treats missing specs as unknown', () => {
    const first = product('first', [
      { group: 'Màn hình', label: 'Kích thước', value: '13.6 inch' },
      { group: 'Bộ nhớ', label: '  RAM ', value: '16 GB' },
      { group: 'Vỏ máy', label: 'Kích thước', value: '30 cm' },
    ])
    const second = product('second', [
      { group: 'Màn hình', label: 'Kích thước', value: '13.4 inch' },
      { group: 'bộ nhớ', label: 'ram', value: '16  gb' },
    ])

    expect(compareSpecRows([first, second, undefined])).toMatchObject([
      { group: 'Màn hình', values: ['13.6 inch', '13.4 inch', null], differs: true },
      { group: 'Bộ nhớ', values: ['16 GB', '16  gb', null], differs: false },
      { group: 'Vỏ máy', values: ['30 cm', null, null], differs: false },
    ])
  })
})
