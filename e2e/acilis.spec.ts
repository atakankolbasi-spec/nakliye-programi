import { test, expect } from '@playwright/test'

test('açılışta üst bantta ürün adı görünür', async ({ page }) => {
  await page.goto('/demo')
  await expect(page.getByRole('banner')).toContainText('ÜRÜN ADI')
})
