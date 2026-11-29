import { expect, test } from '@playwright/test'

test('a shared comparison aligns catalog specs in a fresh browser', async ({ page }) => {
  await page.goto('/compare?slugs=macbook-air-m3,dell-xps-13')

  const comparison = page.getByRole('table', { name: 'Giá, tình trạng hàng và thông số của sản phẩm đã chọn' })
  await expect(comparison.getByRole('link', { name: 'MacBook Air M3' })).toBeVisible()
  await expect(comparison.getByRole('link', { name: 'Dell XPS 13' })).toBeVisible()
  await expect(comparison.getByText('13.6 inch')).toBeVisible()
  await expect(comparison.getByText('13.4 inch')).toBeVisible()
  await expect(comparison.getByText('Apple M3')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Chỉ hiện thông số khác biệt' }).check()
  await expect(comparison.getByText('Apple M3')).toHaveCount(0)
  await expect(comparison.getByText('13.6 inch')).toBeVisible()

  await page.getByRole('link', { name: 'Danh sách đã lưu' }).click()
  await expect(page.getByText('Chưa chọn sản phẩm để so sánh')).toBeVisible()
})

test('local comparisons load current offers and allow removing an item', async ({ page }) => {
  await page.goto('/products/iphone-15')
  await page.getByRole('main').getByRole('button', { name: 'Thêm so sánh', exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Bỏ khỏi so sánh', exact: true })).toBeVisible()
  await page.goto('/compare')

  await expect(page.getByRole('table').getByRole('link', { name: 'iPhone 15' })).toHaveAttribute('href', '/products/iphone-15?sku=IP15-128-BLK')
  await expect(page.getByRole('row', { name: /giá từ biến thể còn hàng/i })).toContainText('₫')
  await page.getByRole('button', { name: 'Bỏ so sánh iPhone 15' }).click()
  await expect(page.getByText('Chưa chọn sản phẩm để so sánh')).toBeVisible()
})
