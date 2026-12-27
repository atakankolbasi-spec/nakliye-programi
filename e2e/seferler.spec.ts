import { test, expect } from '@playwright/test'

const satir = (page: import('@playwright/test').Page, no: string) => page.getByRole('row').filter({ hasText: no })

test('ilk satır onaylanan örnekle aynı', async ({ page }) => {
  await page.goto('/demo/seferler')
  const ilk = page.getByRole('row').nth(1)
  for (const m of ['S-2412', 'İstanbul → Münih', 'Yurtdışı', 'Aras Tekstil', '34 ABC 123', '34 DRS 456', 'Mehmet Yılmaz', '€ 3.400', '€ 1.150', 'Yolda']) {
    await expect(ilk).toContainText(m)
  }
})

test('tedarikçi araçlı parsiyel sefer', async ({ page }) => {
  await page.goto('/demo/seferler')
  const s = satir(page, 'S-2410')
  for (const m of ['Tedarikçi', 'Öz-Yol Nakliyat', 'Hasan Çelik', '3 yük · 3 müşteri', '₺ 41.500', '₺ 9.750']) {
    await expect(s).toContainText(m)
  }
})

test('arama', async ({ page }) => {
  await page.goto('/demo/seferler')
  const kutu = page.getByRole('searchbox')
  await kutu.fill('tiflis')
  await expect(page.getByRole('row').filter({ hasText: /S-\d+/ }).first()).toContainText('Tiflis')
  for (const s of await page.getByRole('row').filter({ hasText: /S-\d+/ }).all()) await expect(s).toContainText('Tiflis')
  await kutu.fill('S-2409')
  await expect(page.getByRole('row').filter({ hasText: /S-\d+/ })).toHaveCount(1)
  await kutu.fill('böyle bir sefer yok')
  await expect(page.getByText('Sefer bulunamadı')).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: /S-\d+/ })).toHaveCount(0)
})

test('durum sekmeleri adet gösterir ve süzer', async ({ page }) => {
  await page.goto('/demo/seferler')
  const yolda = page.getByRole('tab', { name: /^Yolda · \d+$/ })
  await expect(yolda).toBeVisible()
  const adet = Number((await yolda.innerText()).split('·')[1])
  await yolda.click()
  await expect(yolda).toHaveAttribute('aria-selected', 'true')
  const satirlar = page.getByRole('row').filter({ hasText: /S-\d+/ })
  await expect(satirlar).toHaveCount(Math.min(adet, 8))
  for (const s of await satirlar.all()) await expect(s).toContainText('Yolda')
})

test('sayfalama', async ({ page }) => {
  await page.goto('/demo/seferler')
  await expect(page.getByTestId('alt-bilgi')).toContainText('1–8')
  await page.getByRole('button', { name: 'Sonraki sayfa' }).click()
  await expect(page.getByTestId('alt-bilgi')).toContainText('9–16')
  await expect(page.getByRole('row').nth(1)).not.toContainText('S-2412')
  await expect(page.getByRole('row').nth(1)).toContainText('S-2404')
  // Süzünce ilk sayfaya döner.
  await page.getByRole('searchbox').fill('aras')
  await expect(page.getByTestId('alt-bilgi')).toContainText('1–')
})
