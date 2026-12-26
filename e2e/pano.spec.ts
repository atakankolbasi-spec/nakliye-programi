import { test, expect, type Page } from '@playwright/test'

const gosterge = (page: Page, ad: string) => page.getByTestId('gosterge').filter({ hasText: ad }).getByTestId('gosterge-deger')

test('dört gösterge ₺ ile görünür', async ({ page }) => {
  await page.goto('/')
  for (const ad of ['Toplam Gelir', 'Toplam Gider', 'Net Kâr', 'Km Başına Gelir']) {
    await expect(gosterge(page, ad)).toHaveText(/^₺ [\d.,]+$/)
  }
  await expect(page.getByRole('button', { name: 'Ay', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('aralık ayı toplamı örnek veriyle tutar', async ({ page }) => {
  await page.goto('/')
  // Hesap testleriyle aynı kural: planlandı sayılmaz, döviz kurla çevrilir.
  const gelir = await gosterge(page, 'Toplam Gelir').innerText()
  const gider = await gosterge(page, 'Toplam Gider').innerText()
  const kar = await gosterge(page, 'Net Kâr').innerText()
  const sayi = (m: string) => Number(m.replace(/[^\d,-]/g, '').replace(',', '.'))
  expect(sayi(gelir)).toBeGreaterThan(0)
  expect(Math.abs(sayi(gelir) - sayi(gider) - sayi(kar))).toBeLessThanOrEqual(1)
})

test('dönem değişince göstergeler değişir', async ({ page }) => {
  await page.goto('/')
  const once = await gosterge(page, 'Toplam Gelir').innerText()
  await page.getByRole('button', { name: 'Yıl', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Yıl', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(gosterge(page, 'Toplam Gelir')).not.toHaveText(once)
})

test('tür filtresi güncel seferleri süzer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Yıl', exact: true }).click()
  await page.getByRole('button', { name: 'Transit', exact: true }).click()
  const satirlar = page.getByTestId('guncel-seferler').getByRole('row').filter({ hasText: /S-\d+/ })
  await expect(satirlar.first()).toBeVisible()
  for (const s of await satirlar.all()) await expect(s).toContainText('Transit')
})

test('dört grafik çizilir', async ({ page }) => {
  await page.goto('/')
  for (const ad of ['Gelir ve Gider', 'En Yoğun Güzergâhlar', 'Gider Dağılımı', 'En Çok Çalışılan Müşteriler']) {
    await expect(page.getByRole('heading', { name: ad })).toBeVisible()
  }
  await expect(page.getByTestId('grafik').locator('svg')).toHaveCount(3)
})

test('verisi olmayan dönem: sıfırlar, boş durum yazısı, NaN yok', async ({ page }) => {
  await page.goto('/?bugun=2020-01-01')
  await expect(gosterge(page, 'Toplam Gelir')).toHaveText('₺ 0')
  await expect(gosterge(page, 'Net Kâr')).toHaveText('₺ 0')
  await expect(gosterge(page, 'Km Başına Gelir')).toHaveText('—')
  await expect(page.getByText('Bu dönemde veri yok')).toHaveCount(5)
  const metin = await page.getByRole('main').innerText()
  expect(metin).not.toMatch(/NaN|Infinity|undefined/)
})
