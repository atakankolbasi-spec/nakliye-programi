import { expect, type Locator, type Page } from '@playwright/test'

export const TELEFON = { width: 390, height: 800 }

/** Sayfa ve verilen kutular yana kaymıyor mu: içerik genişliği görünen genişliği aşmamalı. */
export async function yanaTasmaz(page: Page, secici: string[]) {
  const olcum = await page.evaluate((s) => ({
    sayfa: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    govde: document.body.scrollWidth - document.documentElement.clientWidth,
    kutular: s.map((x) => { const e = document.querySelector(x); return e ? e.scrollWidth - e.clientWidth : -999 }),
  }), secici)
  expect(olcum.sayfa, 'sayfa yana taşıyor').toBeLessThanOrEqual(0)
  expect(olcum.govde, 'gövde yana taşıyor').toBeLessThanOrEqual(0)
  for (const [i, fark] of olcum.kutular.entries()) {
    expect(fark, `${secici[i]} bulunamadı`).not.toBe(-999)
    expect(fark, `${secici[i]} yana kayıyor`).toBeLessThanOrEqual(0)
  }
  await page.mouse.wheel(300, 0)
  expect(await page.evaluate(() => window.scrollX), 'sayfa yana kaydırılabiliyor').toBe(0)
}

/** Öğe yatayda tümüyle ekranın içinde mi (dikey konumdan bağımsız). */
export async function yataydaIcinde(hedef: Locator, ad: string, genislik = TELEFON.width) {
  const k = await hedef.boundingBox()
  expect(k, `${ad} görünmüyor`).not.toBeNull()
  expect(k!.x, `${ad} soldan taşıyor`).toBeGreaterThanOrEqual(0)
  expect(k!.x + k!.width, `${ad} sağdan taşıyor`).toBeLessThanOrEqual(genislik)
}

/** Yalnızca dikey kaydırmayla (fare tekeri) öğeyi tümüyle ekrana getirir; yatay konum değişmemeli. */
export async function dikeyKaydir(page: Page, hedef: Locator) {
  await page.evaluate(() => window.scrollTo(0, 0))
  for (let i = 0; i < 30 && !(await hedef.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight })); i++) {
    await page.mouse.wheel(0, 150)
  }
  expect(await page.evaluate(() => window.scrollX)).toBe(0)
  await expect(hedef).toBeInViewport({ ratio: 1 })
}

/** Açık kart ekranı tam kaplıyor, yana taşmıyor; bütün alanları ve düğmeleri yatayda ekranın içinde. */
export async function kartSigar(page: Page) {
  const kart = page.getByRole('dialog')
  const kutu = await kart.boundingBox()
  expect(kutu!.x).toBe(0)
  expect(kutu!.width).toBe(TELEFON.width)
  await yanaTasmaz(page, ['.cekmece', '.cekmece .govde'])
  for (const e of await kart.locator('input, textarea, button').all()) await yataydaIcinde(e, (await e.getAttribute('aria-label')) ?? (await e.textContent()) ?? 'alan')
  await expect(kart.locator('footer .btn').last()).toBeInViewport({ ratio: 1 })
}

/** Deneme süresini geçmişe çeker: firma salt okunur olur. */
export async function denemeyiBitir(page: Page) {
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('nakliye-bellek-v1')!)
    d.firmalar[0].denemeBitis = '2020-01-01'
    localStorage.setItem('nakliye-bellek-v1', JSON.stringify(d))
  })
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Deneme süreniz bitti')
}
