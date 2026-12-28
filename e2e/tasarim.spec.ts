import { test, expect } from '@playwright/test'
import { TELEFON, yanaTasmaz } from './telefon'

test('pano üst bandı: karşılama, özet satırı, tır görseli ve dönem düğmeleri', async ({ page }) => {
  await page.goto('/demo')
  const bant = page.getByTestId('ust-bant')
  await expect(bant.getByText('Operasyon merkezi')).toBeVisible()
  await expect(bant.getByText(/^(Günaydın|İyi günler|İyi akşamlar), Ahmet$/)).toBeVisible()
  await expect(bant.getByTestId('ust-ozet')).toHaveText(/Aralık 2026 · \d+ sefer · \d+ araç şu an yolda/)
  await expect(bant.getByRole('button', { name: 'Ay', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const resim = bant.locator('img')
  await expect(resim).toBeVisible()
  expect(await resim.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true)
  await expect(resim).toHaveAttribute('alt', '')
})

test('özet satırındaki yoldaki araç sayısı örnek veriyle tutar', async ({ page }) => {
  await page.goto('/demo/seferler')
  await page.goto('/demo')
  await expect(page.getByTestId('ust-ozet')).toContainText('2 araç şu an yolda')
})

test('yazılar ekranda hep büyük harf görünür; e-posta ve şifre kutuları hariç', async ({ page }) => {
  await page.goto('/demo')
  const buyuk = (s: string) => page.locator(s).first().evaluate((e) => getComputedStyle(e).textTransform)
  expect(await buyuk('.menu a')).toBe('uppercase')
  expect(await buyuk('[data-testid=gosterge] .l')).toBe('uppercase')
  expect(await buyuk('td')).toBe('uppercase')
  await page.goto('/demo/cariler')
  expect(await page.getByRole('searchbox').or(page.locator('.inp input')).first().evaluate((e) => getComputedStyle(e).textTransform)).toBe('uppercase')
  await page.goto('/giris')
  expect(await page.getByLabel('E-posta').evaluate((e) => getComputedStyle(e).textTransform)).toBe('none')
  expect(await page.getByLabel('Şifre', { exact: true }).evaluate((e) => getComputedStyle(e).textTransform)).toBe('none')
})

test('gösterge kutularında simge ve küçük eğilim çizgisi var', async ({ page }) => {
  await page.goto('/demo')
  const kutular = page.getByTestId('gosterge')
  await expect(kutular).toHaveCount(4)
  for (const k of await kutular.all()) await expect(k.locator('.ik svg')).toBeVisible()
  await expect(page.getByTestId('gosterge').filter({ hasText: 'Net Kâr' })).toHaveClass(/altin/)
  await expect(page.getByTestId('egilim')).toHaveCount(3)
})

test.describe('390 piksel telefon', () => {
  test.use({ viewport: TELEFON })

  test('menü ekranın altında sabit durur, sayfa yana taşmaz', async ({ page }) => {
    await page.goto('/demo')
    const menu = page.getByRole('navigation', { name: 'Ana menü' })
    const once = await menu.boundingBox()
    expect(once!.y + once!.height).toBeGreaterThan(TELEFON.height - 30)
    expect(once!.y + once!.height).toBeLessThanOrEqual(TELEFON.height)
    await page.mouse.wheel(0, 900)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
    const sonra = await menu.boundingBox()
    expect(Math.round(sonra!.y)).toBe(Math.round(once!.y))
    for (const ad of ['Ana Pano', 'Seferler', 'Cariler', 'Filo', 'Sürücüler']) {
      const k = await menu.getByRole('link', { name: ad }).boundingBox()
      expect(k!.x).toBeGreaterThanOrEqual(0)
      expect(k!.x + k!.width).toBeLessThanOrEqual(TELEFON.width)
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    await yanaTasmaz(page, ['.wrap', '[data-testid=ust-bant]'])
  })

  test('sayfanın sonundaki içerik alttaki menünün arkasında kalmaz', async ({ page }) => {
    await page.goto('/demo/filo')
    await expect(page.getByRole('row').nth(3)).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(() => page.evaluate(() => Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight)).toBe(true)
    const menu = await page.getByRole('navigation', { name: 'Ana menü' }).boundingBox()
    const son = await page.getByRole('main').evaluate((e) => e.lastElementChild!.getBoundingClientRect().bottom)
    expect(son).toBeLessThanOrEqual(menu!.y)
  })

  test('alttaki menüden sayfa değişir', async ({ page }) => {
    await page.goto('/demo')
    await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: 'Filo' }).click()
    await expect(page).toHaveURL(/\/demo\/filo$/)
  })
})
