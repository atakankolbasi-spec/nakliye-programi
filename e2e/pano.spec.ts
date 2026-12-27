import { test, expect, type Page } from '@playwright/test'

const gosterge = (page: Page, ad: string) => page.getByTestId('gosterge').filter({ hasText: ad }).getByTestId('gosterge-deger')

test('dört gösterge ₺ ile görünür', async ({ page }) => {
  await page.goto('/demo')
  for (const ad of ['Toplam Gelir', 'Toplam Gider', 'Net Kâr', 'Km Başına Gelir']) {
    await expect(gosterge(page, ad)).toHaveText(/^₺ [\d.,]+$/)
  }
  await expect(page.getByRole('button', { name: 'Ay', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('aralık ayı toplamı örnek veriyle tutar', async ({ page }) => {
  await page.goto('/demo')
  // Hesap testleriyle aynı kural: planlandı sayılmaz, döviz kurla çevrilir.
  const gelir = await gosterge(page, 'Toplam Gelir').innerText()
  const gider = await gosterge(page, 'Toplam Gider').innerText()
  const kar = await gosterge(page, 'Net Kâr').innerText()
  const sayi = (m: string) => Number(m.replace(/[^\d,-]/g, '').replace(',', '.'))
  expect(sayi(gelir)).toBeGreaterThan(0)
  expect(Math.abs(sayi(gelir) - sayi(gider) - sayi(kar))).toBeLessThanOrEqual(1)
})

test('bugün: planlanan sefer sayılmaz, tutarlar örnek veriyle birebir', async ({ page }) => {
  await page.goto('/demo')
  await page.getByRole('button', { name: 'Bugün', exact: true }).click()
  // 26.12: S-2410 (₺ 41.500 satış, ₺ 31.750 gider) sayılır; S-2409 planlandı olduğu için sayılmaz.
  await expect(gosterge(page, 'Toplam Gelir')).toHaveText('₺ 41.500')
  await expect(gosterge(page, 'Toplam Gider')).toHaveText('₺ 31.750')
  await expect(gosterge(page, 'Net Kâr')).toHaveText('₺ 9.750')
})

test('dövizli sefer kurla TL’ye çevrilir', async ({ page }) => {
  await page.goto('/demo?bugun=2026-12-23')
  await page.getByRole('button', { name: 'Hafta', exact: true }).click()
  await page.getByRole('button', { name: 'Yurtdışı', exact: true }).click()
  // 21–27.12 yurtdışı: yalnız S-2406, € 3.900 satış ve € 2.580 gider, kur 36.
  await expect(gosterge(page, 'Toplam Gelir')).toHaveText('₺ 140.400')
  await expect(gosterge(page, 'Toplam Gider')).toHaveText('₺ 92.880')
  await expect(gosterge(page, 'Net Kâr')).toHaveText('₺ 47.520')
})

test('yıl sonunu aşan haftada gelir-gider grafiği boş kalmaz', async ({ page }) => {
  await page.goto('/demo?bugun=2026-12-29')
  await page.getByRole('button', { name: 'Hafta', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Gelir ve Gider' })).toBeVisible()
})

test('Yeni Sefer düğmesi görünür ama henüz pasif', async ({ page }) => {
  await page.goto('/demo')
  await expect(page.getByRole('button', { name: 'Yeni Sefer' })).toBeDisabled()
})

test('geçersiz bugün parametresi yok sayılır', async ({ page }) => {
  await page.goto('/demo?bugun=2026-02-31')
  await expect(page.getByText('01.12.2026 – 31.12.2026')).toBeVisible()
})

test('dönem değişince göstergeler değişir', async ({ page }) => {
  await page.goto('/demo')
  const once = await gosterge(page, 'Toplam Gelir').innerText()
  await page.getByRole('button', { name: 'Yıl', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Yıl', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(gosterge(page, 'Toplam Gelir')).not.toHaveText(once)
})

test('tür filtresi güncel seferleri süzer', async ({ page }) => {
  await page.goto('/demo')
  await page.getByRole('button', { name: 'Yıl', exact: true }).click()
  await page.getByRole('button', { name: 'Transit', exact: true }).click()
  const satirlar = page.getByTestId('guncel-seferler').getByRole('row').filter({ hasText: /S-\d+/ })
  await expect(satirlar.first()).toBeVisible()
  for (const s of await satirlar.all()) await expect(s).toContainText('Transit')
})

test('dört grafik çizilir', async ({ page }) => {
  await page.goto('/demo')
  for (const ad of ['Gelir ve Gider', 'En Yoğun Güzergâhlar', 'Gider Dağılımı', 'En Çok Çalışılan Müşteriler']) {
    await expect(page.getByRole('heading', { name: ad })).toBeVisible()
  }
  await expect(page.getByTestId('grafik').locator('svg')).toHaveCount(3)
})

test('verisi olmayan dönem: sıfırlar, boş durum yazısı, NaN yok', async ({ page }) => {
  await page.goto('/demo?bugun=2020-01-01')
  await expect(gosterge(page, 'Toplam Gelir')).toHaveText('₺ 0')
  await expect(gosterge(page, 'Net Kâr')).toHaveText('₺ 0')
  await expect(gosterge(page, 'Km Başına Gelir')).toHaveText('—')
  await expect(page.getByText('Bu dönemde veri yok')).toHaveCount(5)
  const metin = await page.getByRole('main').innerText()
  expect(metin).not.toMatch(/NaN|Infinity|undefined/)
})
