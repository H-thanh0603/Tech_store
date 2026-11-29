// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { CompareClient } from '@/components/commerce/compare-client'
import type { CompareProduct } from '@/lib/catalog/compare'
import { getCompare, toggleCompare } from '@/lib/customer/local-lists'
import { formatPrice } from '@/lib/format'

const saved = { id: 'saved', slug: 'saved', name: 'Đã lưu', brandName: null, minPrice: 123, imageUrl: null, categorySlug: 'laptop' }

function product(slug: string, specs: CompareProduct['specs']): CompareProduct {
  return { slug, name: slug, url: `https://example.com/products/${slug}`, brand: null, categoryName: 'Laptop', images: [], variants: [], specs }
}

afterEach(() => {
  window.localStorage.clear()
  vi.unstubAllGlobals()
})

it('renders shared products independently and shows only known differences when requested', async () => {
  toggleCompare(saved)
  render(<CompareClient sharedSlugs={['first', 'second', 'gone']} sharedProducts={[
    product('first', [
      { group: 'Hiệu năng', label: 'RAM', value: '8 GB' },
      { group: 'Pin', label: 'Thời lượng', value: '10 giờ' },
    ]),
    product('second', [{ group: 'Hiệu năng', label: 'RAM', value: '16 GB' }]),
  ]} />)

  expect(screen.queryByText(saved.name)).toBeNull()
  expect(screen.getByText('Sản phẩm không còn hiển thị.')).toBeInTheDocument()
  expect(screen.getByText('Thời lượng')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Chỉ hiện thông số khác biệt' }))
  expect(screen.queryByText('Thời lượng')).toBeNull()
  expect(screen.getByText('RAM')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Sao chép liên kết' }))
  const link = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Liên kết so sánh' })
  expect(new URL(link.value).searchParams.get('slugs')).toBe('first,second')
  expect(getCompare()).toHaveLength(1)
})

it('keeps saved items removable when the catalog fails and retries for current offers', async () => {
  toggleCompare(saved)
  const latest = product(saved.slug, [])
  latest.variants = [{ sku: 'sku', attributes: {}, price: 100_000, inStock: true }]
  const fetcher = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ product: latest }))
  vi.stubGlobal('fetch', fetcher)

  render(<CompareClient />)
  await screen.findByRole('alert')
  expect(screen.getByRole('button', { name: `Bỏ so sánh ${saved.name}` })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  const priceRow = await screen.findByRole('row', { name: /giá từ biến thể còn hàng/i })
  expect(priceRow.textContent).toContain(formatPrice(100_000))
  expect(priceRow.textContent).not.toContain(formatPrice(saved.minPrice))
  expect(screen.getByRole('link', { name: saved.slug })).toHaveAttribute('href', '/products/saved?sku=sku')
  expect(fetcher).toHaveBeenCalledTimes(2)
})
