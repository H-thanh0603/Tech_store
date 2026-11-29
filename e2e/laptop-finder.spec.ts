import { expect, test } from '@playwright/test'

test('finds an in-budget laptop and opens the exact SKU', async ({ page }) => {
  await page.goto('/products?category=laptop')
  await page.getByRole('link', { name: 'Tìm laptop theo nhu cầu và ngân sách' }).click()
  await page.getByLabel('Nhu cầu chính').selectOption('hoc-tap')
  await page.getByLabel('Ngân sách tối đa (₫)').fill('100000000')
  await page.getByRole('button', { name: 'Tìm máy còn hàng' }).click()

  const results = page.getByRole('region', { name: 'Máy phù hợp' })
  await expect(results.getByText('Còn hàng · Học tập').first()).toBeVisible()
  const offerLink = results.getByRole('link', { name: /Xem phiên bản này/ }).first()
  const href = await offerLink.getAttribute('href')
  const variant = new URL(href!, page.url()).searchParams.get('variant')
  expect(variant).toMatch(/^[0-9a-f-]{36}$/)

  await offerLink.click()
  await expect(page.locator('input[name="variantId"]').first()).toHaveValue(variant!)

  await page.goto('/laptop-finder?useCase=hoc-tap&budget=1')
  await expect(page.getByText('Chưa có máy còn hàng phù hợp ngân sách')).toBeVisible()
})
