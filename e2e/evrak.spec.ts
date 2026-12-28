import { test, expect, type Locator, type Page } from '@playwright/test'
import { TELEFON } from './telefon'
import { cikisYap, davetleKatil, girisYap, kayitOl } from './yardimci'

const git = async (page: Page, ad: string) => {
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: ad }).click()
  await expect(page.getByRole('heading', { name: ad, level: 1 })).toBeAttached()
}
const kart = (page: Page) => page.getByRole('dialog')
const detay = (page: Page) => page.getByTestId('sefer-detay')
const evrak = (page: Page, no = 'SF-1001') => page.getByRole('dialog', { name: `${no} belgeleri` })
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
interface Yuk { musteri: string; yukleme: string; teslim: string; navlun: string; palet: string; kg: string; m3: string; ldm: string; belge?: Record<string, string> }
async function yukDoldur(kutu: Locator, y: Yuk) {
  await kutu.getByLabel('Müşteri').selectOption({ label: y.musteri })
  await kutu.getByLabel(/^Navlun/).fill(y.navlun)
  await kutu.getByLabel('Yükleme yeri').fill(y.yukleme)
  await kutu.getByLabel('Teslim yeri').fill(y.teslim)
  await kutu.getByLabel('Yükleme tarihi').fill('2026-12-28')
  await kutu.getByLabel('Teslim tarihi').fill('2027-01-04')
  for (const [etiket, deger] of [['Palet', y.palet], ['Kg', y.kg], ['m³', y.m3], ['LDM', y.ldm]] as const) await kutu.getByLabel(etiket, { exact: true }).fill(deger)
  if (y.belge) {
    await kutu.getByText('CMR ve Ladelist bilgileri').click()
    for (const [etiket, deger] of Object.entries(y.belge)) await kutu.getByLabel(etiket, { exact: true }).fill(deger)
  }
}
const ege: Yuk = {
  musteri: 'Ege Tekstil A.Ş.', yukleme: 'Ankara', teslim: 'Rotterdam', navlun: '2.650', palet: '14', kg: '9.000', m3: '16,8', ldm: '5,6',
  belge: { 'Gönderici adresi': 'OSB 12. Cad. No 4 Sincan Ankara', 'Alıcı': 'Holland Textiles BV', 'Alıcı adresi': 'Havenstraat 5 Rotterdam', 'Malın cinsi': 'Kumaş', 'Ambalaj': 'Rulo', 'Vade (gün)': '45' },
}
const seramik: Yuk = { musteri: 'Anadolu Seramik', yukleme: 'Eskişehir', teslim: 'Rotterdam', navlun: '2200', palet: '10', kg: '7000', m3: '12', ldm: '4' }
/** Yeni firmada cari, araç ve sürücü ekler; onaylanan örnekteki seferi (iki müşterinin yükü, euro) kaydeder. */
async function ornekSefer(page: Page) {
  await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', 'Ege Tekstil A.Ş.')
  await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', 'Anadolu Seramik')
  await kayitEkle(page, 'Filo', 'Yeni Araç', 'Plaka', '06 DRS 723')
  await kayitEkle(page, 'Filo', 'Yeni Araç', 'Plaka', '06 DRS 724', 'Dorse')
  await kayitEkle(page, 'Sürücüler', 'Yeni Sürücü', 'Ad soyad', 'Emre Arslan')
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await kart(page).getByRole('button', { name: 'Yurtdışı', exact: true }).click()
  await kart(page).getByRole('button', { name: '€ Euro' }).click()
  await kart(page).getByLabel(/^Kur/).fill('36')
  await kart(page).getByLabel('Çekici').selectOption({ label: '06 DRS 723' })
  await kart(page).getByLabel('Dorse').selectOption({ label: '06 DRS 724' })
  await kart(page).getByLabel('Sürücü', { exact: true }).selectOption({ label: 'Emre Arslan' })
  await yukDoldur(yukKutusu(page, 1), ege)
  await kart(page).getByRole('button', { name: 'Yük Ekle' }).click()
  await yukDoldur(yukKutusu(page, 2), seramik)
  await kart(page).getByLabel('Not', { exact: true }).fill('Kapıkule çıkışlı. Yükler üst üste konulmaz.')
  await kaydet(page)
  await expect(detay(page).getByRole('heading', { name: 'SF-1001' })).toBeVisible()
}
const belgeAc = async (page: Page, dugme: string) => {
  await detay(page).getByRole('button', { name: dugme, exact: true }).click()
  await expect(evrak(page)).toBeVisible()
}
/** Yazdırılan PDF'in sayfa sayısı ve ilk sayfanın boyutu (punto). */
async function pdfOlc(page: Page) {
  const veri = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  if (process.env.PDF_KAYDET) (await import('node:fs')).writeFileSync(`${process.env.PDF_KAYDET}-${Date.now()}.pdf`, veri)
  const ham = veri.toString('latin1')
  const kutu = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(ham)
  return { sayfa: (ham.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length, en: Math.round(Number(kutu?.[1])), boy: Math.round(Number(kutu?.[2])) }
}

test('Ladelist: sefer bilgileri, her yük bir satır, toplamlar; navlun gizlenebilir', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await belgeAc(page, 'Ladelist')
  const l = page.getByTestId('ladelist')
  await expect(l).toContainText('Aras Nakliyat')
  await expect(l).toContainText('Yükleme listesi · LL-1001')
  for (const m of ['SF-1001', '28.12.2026', '06 DRS 723', '06 DRS 724', 'Emre Arslan', 'Ankara → Rotterdam', 'Yurtdışı']) await expect(l.locator('.kutular')).toContainText(m)
  const satirlar = l.locator('tbody tr')
  await expect(satirlar).toHaveCount(3)
  await expect(satirlar.nth(0).locator('td')).toHaveText(['1', 'Ege Tekstil A.Ş.', 'Holland Textiles BV', 'Kumaş', 'Ankara', 'Rotterdam', '04.01.2027', '14', '9.000', '16,80', '5,60', '€ 2.650'])
  // Gönderici yazılmayan yükte müşterinin ünvanı kullanılır; alıcı ve malın cinsi boş kalır.
  await expect(satirlar.nth(1).locator('td')).toHaveText(['2', 'Anadolu Seramik', '', '', 'Eskişehir', 'Rotterdam', '04.01.2027', '10', '7.000', '12,00', '4,00', '€ 2.200'])
  await expect(l.getByTestId('ladelist-toplam').locator('td')).toHaveText(['Toplam · 2 yük · 2 müşteri — Doluluk 24 / 33 palet · 9,60 / 13,60 LDM', '24', '16.000', '28,80', '9,60', '€ 4.850'])
  await expect(l.locator('.not')).toContainText('Kapıkule çıkışlı. Yükler üst üste konulmaz.')

  // Tablo kâğıdın içinde kalır: sağdaki navlun sütunu kesilmez.
  const sigar = async () => {
    const [kagit, tablo, baslik] = await Promise.all([l.boundingBox(), l.locator('table').boundingBox(), l.locator('.bas').boundingBox()])
    expect(tablo!.x + tablo!.width).toBeLessThanOrEqual(baslik!.x + baslik!.width + 0.5)
    expect(tablo!.x + tablo!.width).toBeLessThan(kagit!.x + kagit!.width)
  }
  await sigar()
  await page.emulateMedia({ media: 'print' })
  await sigar()
  await page.emulateMedia({ media: null })

  await evrak(page).getByLabel('Navlunu göster').uncheck()
  await expect(l.getByRole('columnheader', { name: 'Navlun' })).toHaveCount(0)
  await expect(l).not.toContainText('€')
  await expect(satirlar.nth(0).locator('td')).toHaveCount(11)
  await expect(l.getByTestId('ladelist-toplam').locator('td')).toHaveCount(5)
})

test('CMR: her yük için ayrı belge, numaralı kutular; numara yükle birlikte kalır', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await belgeAc(page, 'CMR (2)')
  const cmr = page.getByTestId('cmr')
  await expect(cmr).toHaveCount(2)
  const bir = cmr.nth(0)
  const kutu = (b: Locator, no: number) => b.locator(`[data-kutu="${no}"]`).first()
  await expect(bir.locator('.logo')).toContainText('CMR-0001')
  await expect(kutu(bir, 1)).toContainText('Ege Tekstil A.Ş.')
  await expect(kutu(bir, 1)).toContainText('OSB 12. Cad. No 4 Sincan Ankara')
  await expect(kutu(bir, 2)).toContainText('Holland Textiles BV')
  await expect(kutu(bir, 2)).toContainText('Havenstraat 5 Rotterdam')
  await expect(kutu(bir, 16)).toContainText('Aras Nakliyat')
  await expect(kutu(bir, 16)).toContainText('Çekici 06 DRS 723 · Dorse 06 DRS 724')
  await expect(kutu(bir, 16)).toContainText('Sürücü Emre Arslan')
  await expect(kutu(bir, 3)).toContainText('Rotterdam')
  await expect(kutu(bir, 4)).toContainText('Ankara')
  await expect(kutu(bir, 4)).toContainText('28.12.2026')
  await expect(kutu(bir, 5)).toContainText('Ladelist LL-1001')
  await expect(bir.locator('.mal tbody td')).toHaveText(['SF-1001 / 1', '14', 'Rulo', 'Kumaş', '', '9.000', '16,80'])
  await expect(kutu(bir, 13)).toContainText('Yükler üst üste konulmaz.')
  await expect(kutu(bir, 14)).toContainText('Navlun: € 2.650')
  await expect(kutu(bir, 14)).toContainText('Vade 45 gün')
  await expect(kutu(bir, 21)).toContainText('Ankara · 28.12.2026')
  await expect(bir).toContainText('Yük 1 / 2')
  await expect(bir).toContainText('resmî e-CMR değildir')
  // İkinci yük: ambalaj yazılmadı, paletli olduğu için "Palet" basılır; alıcı kutusu boştur.
  const iki = cmr.nth(1)
  await expect(iki.locator('.logo')).toContainText('CMR-0002')
  await expect(kutu(iki, 1)).toContainText('Anadolu Seramik')
  await expect(kutu(iki, 2).locator('p')).toHaveCount(0)
  await expect(iki.locator('.mal tbody td')).toHaveText(['SF-1001 / 2', '10', 'Palet', '', '', '7.000', '12,00'])
  await expect(kutu(iki, 14)).toContainText('Navlun: € 2.200')

  await evrak(page).getByLabel('Navlunu göster').uncheck()
  await expect(page.getByTestId('cmr-navlun')).toHaveCount(0)
  await expect(cmr.nth(0)).not.toContainText('€')

  // İlk yük seferden çıkarılınca kalan yük kendi CMR numarasını korur; yeni yük sıradaki numarayı alır.
  await evrak(page).getByRole('button', { name: 'Belgeleri kapat' }).click()
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  await kart(page).getByRole('button', { name: 'Yük 1 sil' }).click()
  await kart(page).getByRole('button', { name: 'Yük Ekle' }).click()
  await yukDoldur(yukKutusu(page, 2), { ...ege, yukleme: 'Bursa', belge: undefined })
  await kaydet(page)
  await belgeAc(page, 'CMR (2)')
  await expect(cmr.nth(0).locator('.logo')).toContainText('CMR-0002')
  await expect(cmr.nth(0)).toContainText('Yük 1 / 2')
  await expect(cmr.nth(1).locator('.logo')).toContainText('CMR-0003')
  await page.reload()
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await belgeAc(page, 'CMR (2)')
  await expect(cmr.locator('.logo em')).toHaveText(['CMR-0002', 'CMR-0003'])
})

test('yazdırma: yalnızca kâğıtlar basılır; Ladelist tek yatay A4, her CMR ayrı dikey A4', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await belgeAc(page, 'Ladelist')
  await expect(page.getByTestId('ladelist')).toBeVisible()
  expect(await pdfOlc(page)).toEqual({ sayfa: 1, en: 842, boy: 595 })
  await evrak(page).getByRole('tab', { name: 'CMR (2)' }).click()
  await expect(page.getByTestId('cmr')).toHaveCount(2)
  expect(await pdfOlc(page)).toEqual({ sayfa: 2, en: 595, boy: 842 })

  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('#root')).toBeHidden()
  await expect(evrak(page).getByRole('button', { name: 'Yazdır' })).toBeHidden()
  await expect(evrak(page).getByLabel('Navlunu göster')).toBeHidden()
  await expect(page.getByTestId('cmr').first()).toBeVisible()
  // Baskıda kâğıt küçültülmez ve beyazdır.
  expect(await page.locator('.kagit-sar').evaluate((e) => getComputedStyle(e).zoom)).toBe('1')
  expect(await page.getByTestId('cmr').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)')
  await page.emulateMedia({ media: null })

  // Yazdır düğmesi tarayıcının yazdırma penceresini açar.
  await page.evaluate(() => { (window as unknown as { yazdirildi: number }).yazdirildi = 0; window.print = () => { (window as unknown as { yazdirildi: number }).yazdirildi++ } })
  await evrak(page).getByRole('button', { name: 'Yazdır' }).click()
  expect(await page.evaluate(() => (window as unknown as { yazdirildi: number }).yazdirildi)).toBe(1)
})

test('çok yüklü seferde Ladelist taşmaz, her yük için bir CMR sayfası çıkar', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  for (let n = 3; n <= 6; n++) {
    await kart(page).getByRole('button', { name: 'Yük Ekle' }).click()
    await yukDoldur(yukKutusu(page, n), { musteri: 'Anadolu Seramik', yukleme: `Depo ${n}`, teslim: 'Rotterdam', navlun: '100', palet: '1', kg: '500', m3: '1', ldm: '0,4' })
  }
  await kaydet(page)
  await belgeAc(page, 'Ladelist')
  await expect(page.getByTestId('ladelist').locator('tbody tr')).toHaveCount(7)
  expect(await pdfOlc(page)).toEqual({ sayfa: 1, en: 842, boy: 595 })
  await evrak(page).getByRole('tab', { name: 'CMR (6)' }).click()
  await expect(page.getByTestId('cmr')).toHaveCount(6)
  expect(await pdfOlc(page)).toEqual({ sayfa: 6, en: 595, boy: 842 })
})

test('uzun gönderici, alıcı ve mal adlarında Ladelist tablosu kâğıttan taşmaz, CMR tek sayfada kalır', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  for (const n of [1, 2]) {
    const kutu = yukKutusu(page, n)
    if (n === 2) await kutu.getByText('CMR ve Ladelist bilgileri').click()
    await kutu.getByLabel('Gönderici', { exact: true }).fill('Ege Tekstil Sanayi ve Dış Ticaret Anonim Şirketi Ankara Şubesi')
    await kutu.getByLabel('Gönderici adresi').fill('Organize Sanayi Bölgesi 12. Cadde No 4 Kat 2 Daire 7 Sincan Ankara Türkiye '.repeat(2).trim())
    await kutu.getByLabel('Alıcı', { exact: true }).fill('Holland Textiles International Trading and Logistics BV Rotterdam')
    await kutu.getByLabel('Alıcı adresi').fill('Havenstraat 5 Gebouw C Verdieping 3 3024 Rotterdam Zuid-Holland Nederland '.repeat(2).trim())
    await kutu.getByLabel('Malın cinsi').fill('Pamuklu dokuma kumaş topları, ham ve boyalı, karışık renk ve ebatlarda')
    await kutu.getByLabel('Yükleme yeri').fill('Ankara Sincan Organize Sanayi Bölgesi Lojistik Merkezi')
    await kutu.getByLabel('Teslim yeri').fill('Rotterdam Waalhaven Zuidzijde Container Terminal')
  }
  // En uzun not (1000 harf): Ladelist'te tamamı yazar, CMR'de kısaltılır.
  await kart(page).getByLabel('Not', { exact: true }).fill('Kapıkule çıkışlı, yükler üst üste konulmaz. '.repeat(23).slice(0, 1000))
  await kaydet(page)
  await belgeAc(page, 'Ladelist')
  const l = page.getByTestId('ladelist')
  await expect(l.locator('tbody tr')).toHaveCount(3)
  for (const ortam of [null, 'print'] as const) {
    await page.emulateMedia({ media: ortam })
    const [tablo, baslik] = await Promise.all([l.locator('table').boundingBox(), l.locator('.bas').boundingBox()])
    // Tablo, başlık çizgisiyle aynı hizada biter: sağdaki navlun sütunu kesilmez.
    expect(tablo!.x + tablo!.width, ortam ?? 'ekran').toBeLessThanOrEqual(baslik!.x + baslik!.width + 0.5)
    const kutular = (await l.locator('.kutular').boundingBox())!
    expect(kutular.x + kutular.width, ortam ?? 'ekran').toBeLessThanOrEqual(baslik!.x + baslik!.width + 0.5)
  }
  await page.emulateMedia({ media: null })
  await expect(l.locator('tbody tr').nth(0).locator('td').last()).toHaveText('€ 2.650')
  // Bu kadar uzun yazıyla liste ikinci sayfaya geçebilir; yatay A4 kalır ve içerik kesilmez.
  const liste = await pdfOlc(page)
  expect([liste.en, liste.boy]).toEqual([842, 595])
  expect(liste.sayfa).toBeLessThanOrEqual(2)
  await expect(l.locator('.not')).toContainText('konulmaz. Kapıkule çıkışlı, yükler üst üste konulmaz.')
  await evrak(page).getByRole('tab', { name: 'CMR (2)' }).click()
  const cmr = page.getByTestId('cmr')
  await expect(cmr).toHaveCount(2)
  await page.emulateMedia({ media: 'print' })
  for (const n of [0, 1]) {
    const [kagit, cerceve] = await Promise.all([cmr.nth(n).boundingBox(), cmr.nth(n).locator('.cmr').boundingBox()])
    expect(cerceve!.x + cerceve!.width).toBeLessThan(kagit!.x + kagit!.width)
    // Dikey A4 (297 mm ≈ 1123 px) içinde kalır.
    expect(kagit!.height).toBeLessThanOrEqual(1123)
  }
  await page.emulateMedia({ media: null })
  expect(await pdfOlc(page)).toEqual({ sayfa: 2, en: 595, boy: 842 })
})

test('firma başlığı: yönetici adres ve telefonu yazar, belgelerde görünür ve kalıcıdır', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await belgeAc(page, 'Ladelist')
  const l = page.getByTestId('ladelist')
  await expect(l.locator('.bas .f span')).toHaveText('')
  await evrak(page).getByRole('button', { name: 'Firma başlığı' }).click()
  await evrak(page).getByLabel('Firma adresi').fill('  Ostim OSB 12. Cad. No 4 Ankara ')
  await evrak(page).getByLabel('Firma telefonu').fill('0312 555 01 01')
  await evrak(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(evrak(page).getByLabel('Firma adresi')).toHaveCount(0)
  await expect(l.locator('.bas .f span')).toHaveText('Ostim OSB 12. Cad. No 4 Ankara · Tel 0312 555 01 01')
  // Belge penceresi ve seçili sefer yerinde kalır.
  await expect(l).toContainText('LL-1001')
  await evrak(page).getByRole('tab', { name: 'CMR (2)' }).click()
  await expect(page.getByTestId('cmr').first().locator('[data-kutu="16"]')).toContainText('Ostim OSB 12. Cad. No 4 Ankara')
  await expect(page.getByTestId('cmr').first().locator('[data-kutu="16"]')).toContainText('Tel 0312 555 01 01')
  await page.reload()
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await belgeAc(page, 'Ladelist')
  await expect(l.locator('.bas .f span')).toHaveText('Ostim OSB 12. Cad. No 4 Ankara · Tel 0312 555 01 01')
  // Kayıtlı değer formda hazır gelir.
  await evrak(page).getByRole('button', { name: 'Firma başlığı' }).click()
  await expect(evrak(page).getByLabel('Firma adresi')).toHaveValue('Ostim OSB 12. Cad. No 4 Ankara')
  // Esc önce formu kapatır (yazılan kaydedilmez); belge penceresi açık kalır.
  await evrak(page).getByLabel('Firma adresi').fill('Yanlışlıkla yazıldı')
  await page.keyboard.press('Escape')
  await expect(evrak(page).getByLabel('Firma adresi')).toHaveCount(0)
  await expect(l.locator('.bas .f span')).toHaveText('Ostim OSB 12. Cad. No 4 Ankara · Tel 0312 555 01 01')
  await page.keyboard.press('Escape')
  await expect(evrak(page)).toHaveCount(0)
  await expect(detay(page)).toBeVisible()
})

test('operasyon ve görüntüleyici belgeleri açar ama firma başlığını değiştiremez; başka firma adresi görmez', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await belgeAc(page, 'Ladelist')
  await evrak(page).getByRole('button', { name: 'Firma başlığı' }).click()
  await evrak(page).getByLabel('Firma adresi').fill('Ostim OSB Ankara')
  await evrak(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(page.getByTestId('ladelist')).toContainText('Ostim OSB Ankara')
  await evrak(page).getByRole('button', { name: 'Belgeleri kapat' }).click()

  await davetleKatil(page, 'Görüntüleyici', { adSoyad: 'Gül Gören', eposta: 'gul@aras.test' })
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await belgeAc(page, 'CMR (2)')
  await expect(page.getByTestId('cmr')).toHaveCount(2)
  await expect(page.getByTestId('cmr').first()).toContainText('Ostim OSB Ankara')
  await expect(evrak(page).getByRole('button', { name: 'Firma başlığı' })).toHaveCount(0)
  await expect(evrak(page).getByRole('button', { name: 'Yazdır' })).toBeVisible()
  await evrak(page).getByRole('button', { name: 'Belgeleri kapat' }).click()
  await cikisYap(page)

  await girisYap(page)
  await davetleKatil(page, 'Operasyon', { adSoyad: 'Okan Operasyon', eposta: 'okan@aras.test' })
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await belgeAc(page, 'Ladelist')
  await expect(page.getByTestId('ladelist')).toContainText('Ostim OSB Ankara')
  await expect(evrak(page).getByRole('button', { name: 'Firma başlığı' })).toHaveCount(0)
  await evrak(page).getByRole('button', { name: 'Belgeleri kapat' }).click()
  await cikisYap(page)

  await kayitOl(page, { adSoyad: 'Banu Batum', firmaAdi: 'Batum Lojistik', eposta: 'banu@batum.test', sifre: 'gizli-sifre' })
  await git(page, 'Seferler')
  await expect(page.getByText('Henüz sefer eklenmedi')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Ostim OSB Ankara')
})

test('belge penceresi: Esc ve kapat düğmesiyle kapanır; silinmiş seferin belgesi de açılır', async ({ page }) => {
  await kayitOl(page)
  await ornekSefer(page)
  await belgeAc(page, 'Ladelist')
  await expect(evrak(page).getByRole('button', { name: 'Belgeleri kapat' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(evrak(page)).toHaveCount(0)
  await expect(detay(page)).toBeVisible()
  await belgeAc(page, 'CMR (2)')
  await expect(evrak(page).getByRole('tab', { name: 'CMR (2)' })).toHaveAttribute('aria-selected', 'true')
  await evrak(page).getByRole('button', { name: 'Belgeleri kapat' }).click()
  await expect(evrak(page)).toHaveCount(0)
  // Yükleme Planı da açılır (ayrıntısı plan.spec.ts'te).
  await expect(detay(page).getByRole('button', { name: 'Yükleme Planı' })).toBeEnabled()

  await detay(page).getByRole('button', { name: 'Seferi sil' }).click()
  await detay(page).getByRole('button', { name: 'Evet, sil' }).click()
  await page.getByRole('button', { name: 'Silinenler' }).click()
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await belgeAc(page, 'Ladelist')
  await expect(page.getByTestId('ladelist')).toContainText('LL-1001')
})

test('tedarikçi aracıyla taşınan seferde plaka, sürücü ve alt taşıyıcı belgeye yazılır', async ({ page }) => {
  await kayitOl(page)
  await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', 'Ege Tekstil A.Ş.')
  await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', 'Öz-Yol Nakliyat', 'Tedarikçi')
  await git(page, 'Seferler')
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await kart(page).getByRole('button', { name: 'Tedarikçi aracı' }).click()
  await kart(page).getByLabel('Tedarikçi', { exact: true }).selectOption({ label: 'Öz-Yol Nakliyat' })
  await kart(page).getByLabel('Plaka').fill('35 ozy 35')
  await kart(page).getByLabel('Sürücü adı').fill('Hasan Çelik')
  await yukDoldur(yukKutusu(page, 1), { ...ege, belge: undefined })
  await kaydet(page)
  await belgeAc(page, 'Ladelist')
  const kutular = page.getByTestId('ladelist').locator('.kutular > div')
  await expect(kutular.nth(2)).toHaveText('Çekici35 OZY 35')
  await expect(kutular.nth(3)).toHaveText('Dorse—')
  await expect(kutular.nth(4)).toHaveText('SürücüHasan Çelik')
  await evrak(page).getByRole('tab', { name: 'CMR (1)' }).click()
  const cmr = page.getByTestId('cmr')
  await expect(cmr.locator('[data-kutu="16"]')).toContainText('Çekici 35 OZY 35')
  await expect(cmr.locator('[data-kutu="16"]')).toContainText('Sürücü Hasan Çelik')
  await expect(cmr.locator('[data-kutu="17"]')).toContainText('Öz-Yol Nakliyat')
})

test('örnek veride belgeler açılır; firma başlığı düzenlenemez', async ({ page }) => {
  await page.goto('/demo/seferler')
  await page.getByRole('button', { name: 'S-2412 numaralı seferi aç' }).click()
  await detay(page).getByRole('button', { name: 'Ladelist', exact: true }).click()
  const pencere = evrak(page, 'S-2412')
  await expect(page.getByTestId('ladelist')).toContainText('ÖRNEK LOJİSTİK A.Ş.')
  await expect(page.getByTestId('ladelist')).toContainText('LL-2412')
  await expect(pencere.getByRole('button', { name: 'Firma başlığı' })).toHaveCount(0)
  await pencere.getByRole('tab', { name: /^CMR/ }).click()
  await expect(page.getByTestId('cmr').first()).toBeVisible()
})

test.describe('telefon', () => {
  test.use({ viewport: TELEFON })
  test('390 pikselde belge ekrana sığar, yana taşmaz; düğmeler kullanılır', async ({ page }) => {
    await kayitOl(page)
    await ornekSefer(page)
    for (const [dugme, kimlik] of [['Ladelist', 'ladelist'], ['CMR (2)', 'cmr']] as const) {
      await detay(page).getByRole('button', { name: dugme, exact: true }).scrollIntoViewIfNeeded()
      await belgeAc(page, dugme)
      const kagit = page.getByTestId(kimlik).first()
      await expect(kagit).toBeVisible()
      const kutu = (await kagit.boundingBox())!
      expect(kutu.x).toBeGreaterThanOrEqual(0)
      expect(kutu.x + kutu.width).toBeLessThanOrEqual(TELEFON.width)
      // Kâğıt en-boy oranını korur (yatay 297:210, dikey 210:297).
      expect(kutu.width / kutu.height).toBeCloseTo(kimlik === 'ladelist' ? 297 / 210 : 210 / 297, 1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
      expect(await page.locator('.evrak-govde').evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
      for (const ad of ['Yazdır', 'Belgeleri kapat']) {
        const d = (await evrak(page).getByRole('button', { name: ad }).boundingBox())!
        expect(d.x).toBeGreaterThanOrEqual(0)
        expect(d.x + d.width).toBeLessThanOrEqual(TELEFON.width)
        expect(d.height).toBeGreaterThanOrEqual(38)
      }
      await evrak(page).getByLabel('Navlunu göster').uncheck()
      await expect(kagit).not.toContainText('€')
      await evrak(page).getByRole('button', { name: 'Belgeleri kapat' }).click()
      await expect(evrak(page)).toHaveCount(0)
    }
  })
})
