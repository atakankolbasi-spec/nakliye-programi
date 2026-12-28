import { test, expect } from '@playwright/test'
import { TELEFON, yanaTasmaz } from './telefon'
import { kayitOl } from './yardimci'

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

test.describe('sefer haritası ve sefer akışı', () => {
  test('harita açık seferlerin yolunu çizer; konumların tahmini olduğunu yazar', async ({ page }) => {
    await page.goto('/demo')
    const kart = page.getByTestId('harita-kart')
    await expect(kart.getByRole('heading', { name: 'Sefer haritası' })).toBeVisible()
    await expect(kart.getByRole('img', { name: 'Açık seferlerin haritası' })).toBeVisible()
    await expect(kart.getByText('Konumlar tarihe göre tahminidir')).toBeVisible()
    // Örnek veride açık 4 sefer var: 2 yolda, 1 yüklendi, 1 planlandı.
    await expect(kart.getByTestId('rota')).toHaveCount(4)
    await expect(kart.getByTestId('arac-noktasi')).toHaveCount(2)
    await expect(kart.getByTestId('harita-sayi')).toHaveText(['2 yolda', '1 yüklendi', '1 planlandı', '7 müsait araç'])
    const yollar = await kart.locator('path').evaluateAll((p) => p.map((x) => x.getAttribute('d') ?? '').join(' '))
    expect(yollar).not.toMatch(/NaN|Infinity|undefined/)
  })

  test('ilk yoldaki sefer seçili gelir; akıştan başka sefer seçilince harita kartı değişir', async ({ page }) => {
    await page.goto('/demo')
    const secili = page.getByTestId('secili-sefer')
    await expect(secili).toContainText('S-2412')
    await expect(secili).toContainText('İstanbul → Münih')
    await expect(secili).toContainText('34 ABC 123')
    const akis = page.getByTestId('sefer-akisi')
    await expect(akis.getByRole('button', { name: /S-2412/ })).toHaveAttribute('aria-pressed', 'true')
    await akis.getByRole('button', { name: /S-2410/ }).click()
    await expect(akis.getByRole('button', { name: /S-2410/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(akis.getByRole('button', { name: /S-2412/ })).toHaveAttribute('aria-pressed', 'false')
    await expect(secili).toContainText('S-2410')
    await expect(secili).toContainText('İzmir → Ankara')
    await expect(secili).toContainText('35 OZY 10')
  })

  test('akış açık seferleri durum ve ilerleme ile listeler; tür süzgecine uyar', async ({ page }) => {
    await page.goto('/demo')
    const akis = page.getByTestId('sefer-akisi')
    const satirlar = akis.getByRole('button')
    await expect(satirlar).toHaveCount(4)
    await expect(satirlar.first()).toContainText('Yolda')
    await expect(akis.getByRole('button', { name: /S-2411/ })).toContainText('Yüklendi')
    await expect(akis.getByRole('button', { name: /S-2409/ })).toContainText('Planlandı')
    for (const s of await satirlar.all()) await expect(s.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /^\d+$/)
    await page.getByRole('button', { name: 'Transit', exact: true }).click()
    await expect(satirlar).toHaveCount(1)
    await expect(satirlar.first()).toContainText('S-2409')
    await expect(page.getByTestId('secili-sefer')).toContainText('S-2409')
    await expect(page.getByTestId('harita-kart').getByTestId('rota')).toHaveCount(1)
  })

  test('dönem değişse de harita aynı kalır: açık seferler bugünü gösterir', async ({ page }) => {
    await page.goto('/demo')
    await page.getByRole('button', { name: 'Bugün', exact: true }).click()
    await expect(page.getByTestId('harita-kart').getByTestId('rota')).toHaveCount(4)
  })

  test('hiç seferi olmayan yeni firmada boş durum yazısı çıkar, hata olmaz', async ({ page }) => {
    const hatalar: string[] = []
    page.on('pageerror', (e) => hatalar.push(e.message))
    await kayitOl(page)
    await expect(page.getByTestId('harita-kart').getByText('Açık sefer yok')).toBeVisible()
    await expect(page.getByTestId('sefer-akisi').getByText('Yolda ya da hazırlanan sefer yok')).toBeVisible()
    await expect(page.getByTestId('harita-kart').getByTestId('rota')).toHaveCount(0)
    await expect(page.getByTestId('secili-sefer')).toHaveCount(0)
    expect(await page.getByRole('main').innerText()).not.toMatch(/NaN|Infinity|undefined/)
    expect(hatalar).toEqual([])
  })

  test.describe('390 piksel telefon', () => {
    test.use({ viewport: TELEFON })
    test('harita ve akış yana taşmaz; akıştan seçim çalışır', async ({ page }) => {
      await page.goto('/demo')
      await expect(page.getByTestId('harita-kart').getByTestId('rota')).toHaveCount(4)
      await yanaTasmaz(page, ['[data-testid=harita-kart]', '[data-testid=sefer-akisi]'])
      const dugme = page.getByTestId('sefer-akisi').getByRole('button', { name: /S-2410/ })
      await dugme.scrollIntoViewIfNeeded()
      const k = await dugme.boundingBox()
      expect(k!.x).toBeGreaterThanOrEqual(0)
      expect(k!.x + k!.width).toBeLessThanOrEqual(TELEFON.width)
      await dugme.click()
      await expect(page.getByTestId('secili-sefer')).toContainText('S-2410')
    })
  })
})

for (const [sayfa, yol] of [['Cariler', '/demo/cariler'], ['Filo', '/demo/filo'], ['Sürücüler', '/demo/suruculer']] as const) {
  test(`${sayfa}: üstteki dört kutu simgeli yeni biçimde`, async ({ page }) => {
    await page.goto(yol)
    const kutular = page.locator('.k4 .kpi')
    await expect(kutular).toHaveCount(4)
    for (const k of await kutular.all()) {
      await expect(k).toHaveClass(/kutu/)
      await expect(k.locator('.ik svg')).toBeVisible()
      await expect(k.locator('.v')).toBeVisible()
    }
    const renkler = await kutular.evaluateAll((l) => l.map((e) => getComputedStyle(e.querySelector('.ik')!).color))
    expect(new Set(renkler).size).toBe(4)
  })

  test.describe(`${sayfa} 390 piksel telefon`, () => {
    test.use({ viewport: TELEFON })
    test('kutular yana taşmaz, simge ve değer ekranın içinde', async ({ page }) => {
      await page.goto(yol)
      await expect(page.locator('.k4 .kpi .ik svg').first()).toBeVisible()
      await yanaTasmaz(page, ['.k4'])
      for (const k of await page.locator('.k4 .kpi').all()) {
        const kutu = await k.boundingBox()
        for (const ic of [k.locator('.ik'), k.locator('.v')]) {
          const b = await ic.boundingBox()
          expect(b!.x).toBeGreaterThanOrEqual(kutu!.x)
          expect(b!.x + b!.width).toBeLessThanOrEqual(kutu!.x + kutu!.width + 0.5)
        }
      }
    })
  })
}

test.describe('sol menü (geniş ekran)', () => {
  test('menü solda, alt alta durur; içerik onun sağından başlar ve yana taşmaz', async ({ page }) => {
    await page.goto('/demo')
    const menu = page.getByRole('navigation', { name: 'Ana menü' })
    const kutu = (await menu.boundingBox())!
    expect(kutu.x).toBeLessThan(40)
    expect(kutu.x + kutu.width).toBeLessThanOrEqual(240)
    const pano = (await menu.getByRole('link', { name: 'Ana Pano' }).boundingBox())!
    const sefer = (await menu.getByRole('link', { name: 'Seferler' }).boundingBox())!
    expect(sefer.y).toBeGreaterThan(pano.y + pano.height - 1)
    expect(Math.abs(sefer.x - pano.x)).toBeLessThan(2)
    const bant = (await page.getByTestId('ust-bant').boundingBox())!
    expect(bant.x).toBeGreaterThanOrEqual(236)
    await yanaTasmaz(page, ['.wrap', '[data-testid=ust-bant]'])
    await expect(page.getByText('Operasyon Platformu')).toBeVisible()
  })

  test('sayfa aşağı kaydırılınca menü yerinde kalır; menüden sayfa değişir', async ({ page }) => {
    await page.goto('/demo')
    const menu = page.getByRole('navigation', { name: 'Ana menü' })
    const once = (await menu.boundingBox())!
    await page.mouse.wheel(0, 900)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
    const sonra = (await menu.boundingBox())!
    expect(Math.abs(sonra.y - once.y)).toBeLessThan(2)
    await menu.getByRole('link', { name: 'Cariler' }).click()
    await expect(page).toHaveURL(/\/demo\/cariler$/)
    await expect(menu.getByRole('link', { name: 'Cariler' })).toHaveAttribute('aria-current', 'page')
  })

  test('giriş yapan kullanıcıda firma adı menünün altında görünür, hesap menüsü açılır', async ({ page }) => {
    await kayitOl(page)
    const ust = page.locator('.top')
    await expect(ust.locator('.who b')).toBeVisible()
    const kim = (await ust.locator('.who').boundingBox())!
    expect(kim.x + kim.width).toBeLessThanOrEqual(240)
    await page.getByRole('button', { name: 'Hesap menüsü' }).click()
    const cikis = page.getByRole('menuitem', { name: 'Çıkış' })
    await expect(cikis).toBeInViewport({ ratio: 1 })
  })
})
