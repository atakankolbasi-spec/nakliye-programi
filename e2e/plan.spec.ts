import { test, expect, type Locator, type Page } from '@playwright/test'
import { TELEFON } from './telefon'
import { cikisYap, davetleKatil, girisYap, kayitOl } from './yardimci'

const git = async (page: Page, ad: string) => {
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: ad }).click()
  await expect(page.getByRole('heading', { name: ad, level: 1 })).toBeAttached()
}
const kart = (page: Page) => page.getByRole('dialog')
const detay = (page: Page) => page.getByTestId('sefer-detay')
const plan = (page: Page, no = 'SF-1001') => page.getByRole('dialog', { name: `${no} yükleme planı` })
const yukKutusu = (page: Page, n: number) => kart(page).getByRole('group', { name: `Yük ${n}`, exact: true })
const kaydet = async (page: Page) => {
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toHaveCount(0)
}
async function kayitEkle(page: Page, sayfa: string, dugme: string, etiket: string, deger: string, tur?: string) {
  await git(page, sayfa)
  await page.getByRole('button', { name: dugme }).click()
  if (tur) await kart(page).getByRole('button', { name: tur, exact: true }).click()
  await kart(page).getByLabel(etiket).fill(deger)
  await kaydet(page)
}
interface Yuk { musteri: string; yukleme: string; teslim: string; palet: string; kg: string; m3: string; ldm: string }
async function yukDoldur(kutu: Locator, y: Yuk) {
  await kutu.getByLabel('Müşteri').selectOption({ label: y.musteri })
  await kutu.getByLabel(/^Navlun/).fill('1000')
  await kutu.getByLabel('Yükleme yeri').fill(y.yukleme)
  await kutu.getByLabel('Teslim yeri').fill(y.teslim)
  await kutu.getByLabel('Yükleme tarihi').fill('2026-12-28')
  await kutu.getByLabel('Teslim tarihi').fill('2027-01-04')
  for (const [etiket, deger] of [['Palet', y.palet], ['Kg', y.kg], ['m³', y.m3], ['LDM', y.ldm]] as const) await kutu.getByLabel(etiket, { exact: true }).fill(deger)
}
const ege: Yuk = { musteri: 'Ege Tekstil A.Ş.', yukleme: 'Ankara', teslim: 'Rotterdam', palet: '14', kg: '9.000', m3: '16,8', ldm: '5,6' }
const seramik: Yuk = { musteri: 'Anadolu Seramik', yukleme: 'Eskişehir', teslim: 'Köln', palet: '10', kg: '7000', m3: '12', ldm: '4' }
const cam: Yuk = { musteri: 'Marmara Cam', yukleme: 'Bursa', teslim: 'Münih', palet: '5', kg: '3500', m3: '6', ldm: '2' }
/** Yeni firmada üç cari, araç ve sürücü ekler; verilen yüklerle bir sefer kaydeder (onaylanan örnek: üç müşterinin yükü). */
async function ornekSefer(page: Page, yukler: Yuk[] = [ege, seramik, cam]) {
  for (const unvan of ['Ege Tekstil A.Ş.', 'Anadolu Seramik', 'Marmara Cam']) await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', unvan)
  await kayitEkle(page, 'Filo', 'Yeni Araç', 'Plaka', '06 DRS 723')
  await kayitEkle(page, 'Filo', 'Yeni Araç', 'Plaka', '06 DRS 724', 'Dorse')
  await kayitEkle(page, 'Sürücüler', 'Yeni Sürücü', 'Ad soyad', 'Emre Arslan')
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await kart(page).getByLabel('Çekici').selectOption({ label: '06 DRS 723' })
  await kart(page).getByLabel('Dorse').selectOption({ label: '06 DRS 724' })
  await kart(page).getByLabel('Sürücü', { exact: true }).selectOption({ label: 'Emre Arslan' })
  for (const [i, y] of yukler.entries()) {
    if (i > 0) await kart(page).getByRole('button', { name: 'Yük Ekle' }).click()
    await yukDoldur(yukKutusu(page, i + 1), y)
  }
  await kart(page).getByLabel('Not', { exact: true }).fill('Cam yükü kapı tarafında, üstüne yük konulmaz.')
  await kaydet(page)
  await expect(detay(page).getByRole('heading', { name: 'SF-1001' })).toBeVisible()
}
const planAc = async (page: Page, no = 'SF-1001') => {
  await detay(page).getByRole('button', { name: 'Yükleme Planı' }).click()
  await expect(plan(page, no)).toBeVisible()
}
const izgara = (page: Page) => plan(page).locator('.plan-ekran').getByTestId('plan-izgara')
/** 33 yerin iniş sıraları, önden arkaya: dolu yerde sıra numarası, boş yerde nokta. */
const yerler = async (kap: Locator) => (await kap.locator('i').evaluateAll((y) => y.map((e) => (e as HTMLElement).dataset.sira || '.'))).join('')
const sira = (page: Page) => plan(page).getByTestId('plan-sira').locator('li')
const siraAdlari = (page: Page) => sira(page).locator('.m > b').allInnerTexts()
const goruntu = async (page: Page, ad: string) => {
  if (process.env.GORUNTU) await page.screenshot({ path: `${process.env.GORUNTU}/${ad}.png` })
}

test('plan: son inecek en öne, ilk inecek arka kapıya yerleşir; toplamlar ve kontrol doğru', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await planAc(page)
  await expect(plan(page).getByRole('heading', { name: 'Yükleme Planı', level: 2 })).toBeVisible()
  await expect(plan(page).locator('.plan-baslik p')).toHaveText('SF-1001 · Ankara → Münih · Dorse 06 DRS 724')
  // Sıra kaydedilmediyse: ilk girilen yük (Ege) en önde, son iner; son girilen (Cam) kapıda, ilk iner.
  expect(await siraAdlari(page)).toEqual(['MARMARA CAM', 'ANADOLU SERAMİK', 'EGE TEKSTİL A.Ş.'])
  await expect(sira(page).nth(0)).toContainText('İlk iner · kapıda')
  await expect(sira(page).nth(1)).toContainText('Ortada')
  await expect(sira(page).nth(2)).toContainText('Son iner · en önde')
  await expect(sira(page).nth(0)).toContainText('Bursa → Münih')
  for (const m of ['5 palet', '3.500 kg', '2,00 m']) await expect(sira(page).nth(0)).toContainText(m)
  expect(await yerler(izgara(page))).toBe('3'.repeat(14) + '2'.repeat(10) + '1'.repeat(5) + '....')
  await expect(izgara(page).locator('i')).toHaveCount(33)
  await expect(izgara(page)).toHaveAttribute('aria-label', 'Dorsede 33 palet yerinden 29 tanesi dolu')
  // Her yükün rengi sefer ayrıntısındaki rengiyle aynıdır (yük sırasına göre).
  const renkler = await izgara(page).locator('i').evaluateAll((y) => y.map((e) => (e as HTMLElement).style.getPropertyValue('--r')))
  expect([renkler[0], renkler[14], renkler[24], renkler[32]]).toEqual(['var(--yr0)', 'var(--yr1)', 'var(--yr2)', ''])

  await expect(plan(page).getByTestId('plan-palet')).toContainText('29 / 33')
  await expect(plan(page).getByTestId('plan-palet')).toContainText('4 yer boş')
  await expect(plan(page).getByTestId('plan-uzunluk')).toContainText('11,60 m')
  await expect(plan(page).getByTestId('plan-uzunluk')).toContainText('2,00 m boş')
  await expect(plan(page).getByTestId('plan-kg')).toContainText('19.500 kg')
  await expect(plan(page).getByTestId('plan-m3')).toContainText('34,80 m³')
  await expect(plan(page).getByTestId('plan-dolu')).toHaveText('11,60 / 13,60 m dolu')
  await expect(plan(page).getByTestId('plan-sigar')).toHaveText('Sığıyor')
  await expect(plan(page).getByTestId('plan-uygun')).toHaveText('Uygun')
  await expect(plan(page).getByTestId('kontrol-palet')).toContainText('29 / 33')
  await expect(plan(page).getByTestId('kontrol-uzunluk')).toContainText('11,60 / 13,60 m')
  await expect(plan(page).getByTestId('kontrol-agirlik')).toContainText('19.500 / 24.000 kg')
  await expect(plan(page).getByTestId('kontrol-agirlik')).toContainText('4.500 kg pay var')
  // Yandan görünüm: önden arkaya 3, 2, 1.
  expect(await plan(page).getByTestId('plan-yandan').locator('g[data-sira]').evaluateAll((g) => g.map((e) => (e as SVGElement).dataset.sira).join(''))).toBe('321')
  await expect(plan(page).getByTestId('plan-yandan')).toContainText('5,60 m')
  // Müşteri adı sığdığı kutuda yazar, sığmadığında yalnızca sıra numarası kalır; hiçbir yazı kutusundan taşmaz.
  await expect(plan(page).getByTestId('plan-yandan')).toContainText('Ege Tekstil A.Ş.')
  await expect(plan(page).getByTestId('plan-yandan')).not.toContainText('Marmara Cam')
  const tasan = await plan(page).getByTestId('plan-yandan').locator('g[data-sira]').evaluateAll((gruplar) => gruplar.flatMap((g) => {
    const kutu = g.querySelector('rect')!.getBoundingClientRect()
    return [...g.querySelectorAll('text')].filter((t) => t.getBoundingClientRect().left < kutu.left || t.getBoundingClientRect().right > kutu.right).map((t) => t.textContent)
  }))
  expect(tasan).toEqual([])
  await goruntu(page, 'plan-bilgisayar')
})

test('boşaltma sırası oklarla değişir, plan yenilenir ve sıra kalıcıdır; belgeler etkilenmez', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await planAc(page)
  await expect(plan(page).getByRole('button', { name: 'Marmara Cam yükünü daha önce indir' })).toBeDisabled()
  await expect(plan(page).getByRole('button', { name: 'Ege Tekstil A.Ş. yükünü daha sonra indir' })).toBeDisabled()
  await plan(page).getByRole('button', { name: 'Ege Tekstil A.Ş. yükünü daha önce indir' }).click()
  await expect(sira(page).nth(1)).toContainText('Ege Tekstil A.Ş.')
  expect(await siraAdlari(page)).toEqual(['MARMARA CAM', 'EGE TEKSTİL A.Ş.', 'ANADOLU SERAMİK'])
  // Seramik artık son iner: en öne (ilk 10 yer) geçer; renkler yükle birlikte kalır.
  expect(await yerler(izgara(page))).toBe('3'.repeat(10) + '2'.repeat(14) + '1'.repeat(5) + '....')
  expect(await izgara(page).locator('i').first().evaluate((e) => (e as HTMLElement).style.getPropertyValue('--r'))).toBe('var(--yr1)')
  await plan(page).getByRole('button', { name: 'Marmara Cam yükünü daha sonra indir' }).click()
  await expect(sira(page).nth(0)).toContainText('Ege Tekstil A.Ş.')
  await plan(page).getByRole('button', { name: 'Marmara Cam yükünü daha sonra indir' }).click()
  await expect(sira(page).nth(2)).toContainText('Marmara Cam')
  expect(await siraAdlari(page)).toEqual(['EGE TEKSTİL A.Ş.', 'ANADOLU SERAMİK', 'MARMARA CAM'])
  expect(await yerler(izgara(page))).toBe('3'.repeat(5) + '2'.repeat(10) + '1'.repeat(14) + '....')
  await expect(sira(page).nth(0)).toContainText('İlk iner · kapıda')
  // Toplamlar sıradan etkilenmez.
  await expect(plan(page).getByTestId('plan-palet')).toContainText('29 / 33')

  await page.reload()
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await planAc(page)
  expect(await siraAdlari(page)).toEqual(['EGE TEKSTİL A.Ş.', 'ANADOLU SERAMİK', 'MARMARA CAM'])
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()

  // Ladelist'te yükler girildiği sırayla kalır; CMR numaraları değişmez.
  await detay(page).getByRole('button', { name: 'Ladelist', exact: true }).click()
  const satirlar = page.getByTestId('ladelist').locator('tbody tr')
  await expect(satirlar.nth(0)).toContainText('Ege Tekstil A.Ş.')
  await expect(satirlar.nth(2)).toContainText('Marmara Cam')
  await page.getByRole('tab', { name: 'CMR (3)' }).click()
  await expect(page.getByTestId('cmr').nth(0)).toContainText('CMR-0001')
  await expect(page.getByTestId('cmr').nth(0)).toContainText('Ege Tekstil A.Ş.')
  await expect(page.getByTestId('cmr').nth(2)).toContainText('CMR-0003')
})

test('sefer düzenlenince kayıtlı sıra korunur; yeni eklenen yük ilk iner, çıkarılan yük plandan kalkar', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page, [ege, seramik])
  await planAc(page)
  expect(await siraAdlari(page)).toEqual(['ANADOLU SERAMİK', 'EGE TEKSTİL A.Ş.'])
  await plan(page).getByRole('button', { name: 'Ege Tekstil A.Ş. yükünü daha önce indir' }).click()
  await expect(sira(page).nth(0)).toContainText('Ege Tekstil A.Ş.')
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  await kart(page).getByRole('button', { name: 'Yük Ekle' }).click()
  await yukDoldur(yukKutusu(page, 3), cam)
  await kaydet(page)
  await planAc(page)
  expect(await siraAdlari(page)).toEqual(['MARMARA CAM', 'EGE TEKSTİL A.Ş.', 'ANADOLU SERAMİK'])
  expect(await yerler(izgara(page))).toBe('3'.repeat(10) + '2'.repeat(14) + '1'.repeat(5) + '....')
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  await yukKutusu(page, 1).getByRole('button', { name: 'Yük 1 sil' }).click()
  await kaydet(page)
  await planAc(page)
  expect(await siraAdlari(page)).toEqual(['MARMARA CAM', 'ANADOLU SERAMİK'])
  expect(await yerler(izgara(page))).toBe('2'.repeat(10) + '1'.repeat(5) + '.'.repeat(18))
})

test('sığmayan yük: fazla palet yerleştirilmez, kırmızı uyarı verilir; ağırlık ayrıca denetlenir', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page, [{ ...ege, palet: '30', kg: '20.000', ldm: '12' }, { ...seramik, palet: '6', kg: '5000', ldm: '2,4' }])
  await planAc(page)
  expect(await yerler(izgara(page))).toBe('2'.repeat(30) + '1'.repeat(3))
  await expect(plan(page).getByTestId('plan-sigar')).toHaveText('Sığmıyor')
  await expect(plan(page).getByTestId('plan-uygun')).toHaveText('Uygun değil')
  await expect(plan(page).getByTestId('kontrol-palet')).toContainText('3 palet yeri eksik')
  await expect(plan(page).getByTestId('kontrol-palet')).toContainText('36 / 33')
  await expect(plan(page).getByTestId('kontrol-uzunluk')).toContainText('0,80 m fazla')
  await expect(plan(page).getByTestId('kontrol-agirlik')).toContainText('1.000 kg fazla')
  for (const k of ['palet', 'uzunluk', 'agirlik']) await expect(plan(page).getByTestId(`kontrol-${k}`)).toHaveClass('kotu')
  await expect(plan(page).getByTestId('plan-palet')).toContainText('36 / 33')
  // Dolu yazısı çubuğun içinde kalır, uç yazısıyla üst üste binmez.
  await expect(plan(page).getByTestId('plan-uc')).toHaveText('')
  const [cubuk, dolu] = await Promise.all([plan(page).locator('.plan-cetvel').boundingBox(), plan(page).getByTestId('plan-dolu').boundingBox()])
  expect(dolu!.x).toBeGreaterThanOrEqual(cubuk!.x)
  expect(dolu!.x + dolu!.width).toBeLessThanOrEqual(cubuk!.x + cubuk!.width + 1)
  await expect(plan(page).getByTestId('plan-dolu')).toHaveText('14,40 / 13,60 m dolu')
  // Taşan çizim kutunun dışına çıkmaz.
  const [kutu, cizim] = await Promise.all([plan(page).locator('.plan-kart').first().boundingBox(), plan(page).getByTestId('plan-yandan').boundingBox()])
  expect(cizim!.x + cizim!.width).toBeLessThanOrEqual(kutu!.x + kutu!.width)
  await goruntu(page, 'plan-sigmiyor')
  // Kâğıtta da uyarı yazar.
  await expect(plan(page).getByTestId('plan-kagit-toplam')).toContainText('Palet yeri: 3 palet yeri eksik')
})

test('tek yük ve ölçüsü girilmemiş yük: ok yok, plan boş görünür; yalnız LDM girilen yük uzunlukla görünür', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page, [{ ...ege, palet: '', kg: '', m3: '', ldm: '' }])
  await planAc(page)
  await expect(sira(page)).toHaveCount(1)
  await expect(sira(page).first()).toContainText('Tek yük')
  await expect(sira(page).first()).toContainText('Ölçü girilmemiş')
  await expect(plan(page).getByRole('button', { name: /indir$/ })).toHaveCount(0)
  expect(await yerler(izgara(page))).toBe('.'.repeat(33))
  await expect(plan(page).getByTestId('plan-palet')).toContainText('0 / 33')
  await expect(plan(page).getByTestId('plan-uygun')).toHaveText('Uygun')
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  await yukKutusu(page, 1).getByLabel('LDM', { exact: true }).fill('3,5')
  await kaydet(page)
  await planAc(page)
  await expect(sira(page).first()).toContainText('3,50 m')
  await expect(plan(page).getByTestId('plan-dolu')).toHaveText('3,50 m dolu')
  await expect(plan(page).getByTestId('plan-uc')).toHaveText('13,60 m')
  await expect(plan(page).getByTestId('plan-bas')).toHaveText('0 m')
  // Paletsiz 3,50 m'lik yük üç sırayı (9 yer) kaplar.
  expect(await yerler(izgara(page))).toBe('1'.repeat(9) + '.'.repeat(24))
  await expect(plan(page).getByTestId('plan-palet')).toContainText('9 / 33')
  await expect(plan(page).locator('.plan-gos')).toContainText('3,50 m')
})

test('yazdırma: yalnızca beyaz plan kâğıdı basılır, tek yatay A4', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await planAc(page)
  const kagit = plan(page).getByTestId('plan-kagit')
  await expect(kagit).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(kagit).toBeVisible()
  await expect(plan(page).locator('.plan-ekran')).toBeHidden()
  await expect(plan(page).getByRole('button', { name: 'Yazdır' })).toBeHidden()
  await expect(page.getByRole('navigation', { name: 'Ana menü' })).toBeHidden()
  await expect(detay(page)).toBeHidden()
  for (const m of ['Aras Nakliyat', 'Yükleme Planı', 'SF-1001', '06 DRS 723', '06 DRS 724', 'Emre Arslan', 'Ankara → Münih', 'Cam yükü kapı tarafında']) await expect(kagit).toContainText(m)
  expect(await yerler(kagit.getByTestId('plan-izgara'))).toBe('3'.repeat(14) + '2'.repeat(10) + '1'.repeat(5) + '....')
  const satirlar = kagit.locator('tbody tr')
  await expect(satirlar).toHaveCount(4)
  await expect(satirlar.nth(0)).toContainText('Marmara Cam')
  await expect(satirlar.nth(2)).toContainText('Ege Tekstil A.Ş.')
  await expect(kagit.getByTestId('plan-kagit-toplam')).toContainText('29 / 33 palet yeri')
  await expect(kagit.getByTestId('plan-kagit-toplam')).toContainText('11,60 / 13,60')
  await expect(kagit.getByTestId('plan-kagit-toplam')).toContainText('Uygun')
  // Izgara ve tablo kâğıdın içinde kalır.
  const [k, i, t] = await Promise.all([kagit.boundingBox(), kagit.getByTestId('plan-izgara').boundingBox(), kagit.locator('table').boundingBox()])
  for (const kutu of [i!, t!]) {
    expect(kutu.x).toBeGreaterThanOrEqual(k!.x)
    expect(kutu.x + kutu.width).toBeLessThanOrEqual(k!.x + k!.width + 0.5)
  }
  await page.emulateMedia({ media: null })
  const veri = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  if (process.env.GORUNTU) (await import('node:fs')).writeFileSync(`${process.env.GORUNTU}/plan.pdf`, veri)
  const ham = veri.toString('latin1')
  const kutu = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(ham)
  expect({ sayfa: (ham.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length, en: Math.round(Number(kutu?.[1])), boy: Math.round(Number(kutu?.[2])) }).toEqual({ sayfa: 1, en: 842, boy: 595 })
  // Yazdırma ayarı pencere kapanınca kaldırılır.
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  expect(await page.evaluate(() => [...document.head.querySelectorAll('style')].filter((s) => s.textContent?.includes('@page')).length)).toBe(0)
  expect(await page.evaluate(() => document.body.classList.contains('evrak-acik'))).toBe(false)
})

test('çok yüklü seferde plan çıktısı yatay A4 kalır, tablo sonraki sayfaya düzgün geçer', async ({ page }) => {
  test.setTimeout(90_000)
  await kayitOl(page)
  await ornekSefer(page, Array.from({ length: 16 }, (_, i) => ({ ...cam, palet: '2', kg: '500', m3: '1', ldm: '0,8', teslim: `Durak ${i + 1}` })))
  await planAc(page)
  await expect(sira(page)).toHaveCount(16)
  expect(await yerler(izgara(page))).toBe(Array.from({ length: 16 }, (_, i) => String(16 - i).repeat(2)).join('') + '.')
  await expect(plan(page).getByTestId('kontrol-palet')).toContainText('32 / 33')
  const veri = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  const ham = veri.toString('latin1')
  const kutular = [...ham.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/g)].map((k) => `${Math.round(Number(k[1]))}x${Math.round(Number(k[2]))}`)
  expect(kutular.length).toBeGreaterThanOrEqual(2)
  expect(kutular.length).toBeLessThanOrEqual(3)
  expect(new Set(kutular)).toEqual(new Set(['842x595']))
  await page.emulateMedia({ media: 'print' })
  await expect(plan(page).getByTestId('plan-kagit').locator('tbody tr')).toHaveCount(17)
})

test('boş ve az dolu planda ölçü yazısı çubuğun içinde kalır', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page, [{ ...cam, palet: '', kg: '', m3: '', ldm: '' }])
  await planAc(page)
  const icinde = async () => {
    const [cubuk, dolu] = await Promise.all([plan(page).locator('.plan-cetvel').boundingBox(), plan(page).getByTestId('plan-dolu').boundingBox()])
    expect(dolu!.x).toBeGreaterThanOrEqual(cubuk!.x - 0.5)
    expect(dolu!.x + dolu!.width).toBeLessThanOrEqual(cubuk!.x + cubuk!.width + 0.5)
  }
  await expect(plan(page).getByTestId('plan-dolu')).toHaveText('0,00 m dolu')
  await expect(plan(page).getByTestId('plan-bas')).toHaveText('')
  await icinde()
  await page.setViewportSize({ width: 390, height: 844 })
  await icinde()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
})

test('demo: örnek seferlerin planı dolu görünür', async ({ page }) => {
  await page.goto('/demo/seferler')
  await page.getByRole('button', { name: 'S-2410 numaralı seferi aç' }).click()
  await page.getByTestId('sefer-detay').getByRole('button', { name: 'Yükleme Planı', exact: true }).click()
  const pl = page.getByRole('dialog', { name: 'S-2410 yükleme planı' })
  await expect(pl.getByTestId('plan-palet')).toContainText('30 / 33')
  await expect(pl.getByTestId('plan-sira').locator('li')).toHaveCount(3)
  await expect(pl.getByTestId('plan-uygun')).toBeVisible()
})

test('roller: görüntüleyici planı görür ama sırayı değiştiremez; operasyon değiştirir; başka firma göremez', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await davetleKatil(page, 'Görüntüleyici', { adSoyad: 'Gül Gören', eposta: 'gul@aras.test' })
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await planAc(page)
  expect(await siraAdlari(page)).toEqual(['MARMARA CAM', 'ANADOLU SERAMİK', 'EGE TEKSTİL A.Ş.'])
  await expect(plan(page).getByRole('button', { name: /indir$/ })).toHaveCount(0)
  await expect(plan(page).getByText('Oklarla sırayı değiştirince')).toHaveCount(0)
  await expect(plan(page).getByRole('button', { name: 'Yazdır' })).toBeVisible()
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  await cikisYap(page)

  await girisYap(page)
  await davetleKatil(page, 'Operasyon', { adSoyad: 'Okan Operasyon', eposta: 'okan@aras.test' })
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await planAc(page)
  await plan(page).getByRole('button', { name: 'Anadolu Seramik yükünü daha önce indir' }).click()
  await expect(sira(page).nth(0)).toContainText('Anadolu Seramik')
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  await cikisYap(page)

  // Yönetici operasyonun kaydettiği sırayı görür.
  await girisYap(page)
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await planAc(page)
  expect(await siraAdlari(page)).toEqual(['ANADOLU SERAMİK', 'MARMARA CAM', 'EGE TEKSTİL A.Ş.'])
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  await cikisYap(page)

  await kayitOl(page, { adSoyad: 'Banu Batum', firmaAdi: 'Batum Lojistik', eposta: 'banu@batum.test', sifre: 'gizli-sifre' })
  await git(page, 'Seferler')
  await expect(page.getByText('Henüz sefer eklenmedi')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Marmara Cam')
})

test('plan penceresi: Esc ve kapat düğmesi yalnızca planı kapatır; silinmiş seferin planı açılır ama sıra değişmez', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await planAc(page)
  await expect(plan(page).getByRole('button', { name: 'Yükleme planını kapat' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(plan(page)).toHaveCount(0)
  await expect(detay(page)).toBeVisible()
  await planAc(page)
  await plan(page).getByRole('button', { name: 'Yükleme planını kapat' }).click()
  await expect(plan(page)).toHaveCount(0)
  await expect(detay(page)).toBeVisible()
  // Sefer ayrıntısı kapanıp başka sefer açılınca plan kendiliğinden açılmaz.
  await planAc(page)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(detay(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await expect(plan(page)).toHaveCount(0)

  await detay(page).getByRole('button', { name: 'Seferi sil' }).click()
  await detay(page).getByRole('button', { name: 'Evet, sil' }).click()
  await page.getByRole('button', { name: /^Silinenler/ }).click()
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await planAc(page)
  await expect(sira(page)).toHaveCount(3)
  await expect(plan(page).getByRole('button', { name: /indir$/ })).toHaveCount(0)
})

test('örnek veride plan açılır', async ({ page }) => {
  await page.goto('/demo/seferler')
  await page.getByRole('button', { name: 'S-2412 numaralı seferi aç' }).click()
  await planAc(page, 'S-2412')
  await expect(plan(page, 'S-2412').locator('.plan-ekran').getByTestId('plan-izgara').locator('i')).toHaveCount(33)
  await expect(plan(page, 'S-2412').getByTestId('plan-sira').locator('li').first()).toBeVisible()
  await expect(plan(page, 'S-2412').locator('.plan-baslik p')).toContainText('S-2412')
})

test.describe('telefon', () => {
  test.use({ viewport: TELEFON })
  test('390 pikselde plan yana taşmaz; dorse ekrana sığar, oklar kullanılır', async ({ page }) => {
    await kayitOl(page)
    await ornekSefer(page)
    await detay(page).getByRole('button', { name: 'Yükleme Planı' }).scrollIntoViewIfNeeded()
    await planAc(page)
    const tasma = () => page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('.plan-ekran')].map((e) => e.scrollWidth - e.clientWidth)])
    expect(await tasma()).toEqual([0, 0])
    for (const kap of [izgara(page), plan(page).getByTestId('plan-yandan'), plan(page).getByTestId('plan-sira'), plan(page).getByTestId('plan-palet'), plan(page).getByTestId('plan-m3')]) {
      const k = (await kap.boundingBox())!
      expect(k.x).toBeGreaterThanOrEqual(0)
      expect(k.x + k.width).toBeLessThanOrEqual(TELEFON.width)
    }
    // Palet kutuları okunur boyuttadır; hiçbiri ötekinin üstüne binmez.
    const kutular = await izgara(page).locator('i').evaluateAll((y) => y.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }))
    expect(Math.min(...kutular.map((k) => k.w))).toBeGreaterThanOrEqual(22)
    // Kutular 3:2 oranındadır (80×120 palet) ve hepsi dorsenin içindedir.
    for (const k of kutular) expect(k.w / k.h).toBeCloseTo(1.5, 1)
    const dorse = (await plan(page).locator('.plan-dorse').boundingBox())!
    expect(Math.max(...kutular.map((k) => k.x + k.w))).toBeLessThanOrEqual(dorse.x + dorse.width)
    expect(kutular[3].x).toBeGreaterThanOrEqual(kutular[0].x + kutular[0].w)
    expect(kutular[1].y).toBeGreaterThanOrEqual(kutular[0].y + kutular[0].h)
    for (const ad of ['Yazdır', 'Yükleme planını kapat']) {
      const d = (await plan(page).getByRole('button', { name: ad }).boundingBox())!
      expect(d.x).toBeGreaterThanOrEqual(0)
      expect(d.x + d.width).toBeLessThanOrEqual(TELEFON.width)
      expect(d.height).toBeGreaterThanOrEqual(38)
    }
    await goruntu(page, 'plan-telefon-ust')
    const ok = plan(page).getByRole('button', { name: 'Ege Tekstil A.Ş. yükünü daha önce indir' })
    await ok.scrollIntoViewIfNeeded()
    const o = (await ok.boundingBox())!
    expect(o.width).toBeGreaterThanOrEqual(38)
    expect(o.height).toBeGreaterThanOrEqual(38)
    expect(o.x + o.width).toBeLessThanOrEqual(TELEFON.width)
    await ok.click()
    await expect(sira(page).nth(1)).toContainText('Ege Tekstil A.Ş.')
    expect(await yerler(izgara(page))).toBe('3'.repeat(10) + '2'.repeat(14) + '1'.repeat(5) + '....')
    expect(await tasma()).toEqual([0, 0])
    await goruntu(page, 'plan-telefon-sira')
    await page.keyboard.press('Escape')
    await expect(plan(page)).toHaveCount(0)
  })
})
