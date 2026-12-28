import { test, expect, type Locator, type Page } from '@playwright/test'
import { denemeyiBitir, kartSigar, TELEFON, yanaTasmaz } from './telefon'
import { cikisYap, davetleKatil, girisYap, kayitOl } from './yardimci'

const banu = { adSoyad: 'Banu Batum', firmaAdi: 'Batum Lojistik', eposta: 'banu@batum.test', sifre: 'gizli-sifre' }
const git = async (page: Page, ad: string) => {
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: ad }).click()
  await expect(page.getByRole('heading', { name: ad, level: 1 })).toBeAttached()
}
const kart = (page: Page) => page.getByRole('dialog')
const detay = (page: Page) => page.getByTestId('sefer-detay')
const seferSatirlari = (page: Page) => page.locator('.sefer-tablo tbody tr')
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
/** Yeni firmaya sefer için gereken kayıtları ekler: iki müşteri, bir tedarikçi, çekici, dorse, sürücü. */
async function hazirla(page: Page) {
  await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', 'Ege Tekstil A.Ş.')
  await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', 'Anadolu Seramik')
  await kayitEkle(page, 'Cariler', 'Yeni Cari', 'Ünvan', 'Öz-Yol Nakliyat', 'Tedarikçi')
  await kayitEkle(page, 'Filo', 'Yeni Araç', 'Plaka', '06 DRS 723')
  await kayitEkle(page, 'Filo', 'Yeni Araç', 'Plaka', '06 DRS 724', 'Dorse')
  await kayitEkle(page, 'Sürücüler', 'Yeni Sürücü', 'Ad soyad', 'Emre Arslan')
  await git(page, 'Seferler')
}
interface Yuk { musteri: string; yukleme: string; teslim: string; navlun: string; palet?: string; kg?: string; m3?: string; ldm?: string; teslimTarihi?: string }
async function yukDoldur(kutu: Locator, y: Yuk) {
  await kutu.getByLabel('Müşteri').selectOption({ label: y.musteri })
  await kutu.getByLabel(/^Navlun/).fill(y.navlun)
  await kutu.getByLabel('Yükleme yeri').fill(y.yukleme)
  await kutu.getByLabel('Teslim yeri').fill(y.teslim)
  if (y.teslimTarihi) await kutu.getByLabel('Teslim tarihi').fill(y.teslimTarihi)
  for (const [etiket, deger] of [['Palet', y.palet], ['Kg', y.kg], ['m³', y.m3], ['LDM', y.ldm]] as const) if (deger) await kutu.getByLabel(etiket, { exact: true }).fill(deger)
}
const ege: Yuk = { musteri: 'Ege Tekstil A.Ş.', yukleme: 'Ankara', teslim: 'Rotterdam', navlun: '2.650', palet: '14', kg: '9.000', m3: '16,8', ldm: '5,6' }
const seramik: Yuk = { musteri: 'Anadolu Seramik', yukleme: 'Eskişehir', teslim: 'Rotterdam', navlun: '2200', palet: '10', kg: '7000', m3: '12', ldm: '4' }
/** Onaylanan örnekteki sefer: Ankara → Rotterdam, iki müşterinin yükü, euro. */
async function ornekSeferAc(page: Page) {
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
  await kart(page).getByLabel('Yakıt').fill('1650')
  await kart(page).getByLabel('Otoyol ve feribot').fill('1.180')
  await kart(page).getByLabel('Sürücü harcırahı').fill('600')
  await kart(page).getByLabel('Diğer').fill('300')
}

test('yeni firmada sefer yok; ilk sefer eklenir, numara alır, ayrıntısı açılır ve sayfa yenilenince durur', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await expect(page.getByText('Henüz sefer eklenmedi')).toBeVisible()
  await expect(page.getByTestId('sefer-yolda').locator('.v')).toHaveText('0')

  await ornekSeferAc(page)
  // Form, yazarken toplamları gösterir: 24/33 palet, 9,60 LDM, navlun ve net kâr.
  const ozet = kart(page).getByTestId('sefer-ozet')
  await expect(ozet).toContainText('24 / 33')
  await expect(ozet).toContainText('9,60 / 13,60')
  await expect(ozet).toContainText('€ 4.850')
  await expect(ozet).toContainText('€ 1.120')
  await kaydet(page)

  // Kayıttan sonra ayrıntı paneli kendiliğinden açılır.
  const d = detay(page)
  await expect(d.getByRole('heading', { name: 'SF-1001' })).toBeVisible()
  for (const m of ['Ankara → Rotterdam', '06 DRS 723 / 06 DRS 724', 'Emre Arslan', '24 / 33 palet · 9,60 LDM', 'İçindeki Yükler · 2', 'Ege Tekstil A.Ş.', '€ 2.650', '14 palet', '9.000 kg', '16,80 m³', '5,60 LDM',
    'Anadolu Seramik', '€ 2.200', 'Eskişehir → Rotterdam', '€ 1.650', '€ 1.180', '€ 600', '€ 300', '€ 4.850', 'Yurtdışı', 'Planlandı']) await expect(d).toContainText(m)
  await expect(d.getByTestId('net-kar')).toContainText('€ 1.120')

  const satir = seferSatirlari(page)
  await expect(satir).toHaveCount(1)
  for (const m of ['SF-1001', 'Ankara → Rotterdam', 'Yurtdışı', '2 yük · 2 müşteri', '06 DRS 723', '06 DRS 724', 'Emre Arslan', '24 palet · 16.000 kg', '€ 4.850', '€ 1.120', 'Planlandı']) await expect(satir).toContainText(m)
  await expect(page.getByTestId('sefer-hazirlik').locator('.v')).toHaveText('1')

  await page.reload()
  await expect(seferSatirlari(page)).toHaveCount(1)
  await expect(seferSatirlari(page)).toContainText('SF-1001')
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await expect(detay(page).getByTestId('net-kar')).toContainText('€ 1.120')
})

test('boş form kaydedilmez; eksik alanlar tek tek işaretlenir', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toBeVisible()
  await expect(kart(page).getByRole('alert')).toContainText('Eksik ya da hatalı alanlar var')
  for (const etiket of ['Çekici', 'Müşteri', 'Yükleme yeri', 'Teslim yeri']) await expect(kart(page).getByLabel(etiket)).toHaveAttribute('aria-invalid', 'true')
  await expect(kart(page).getByLabel('Sürücü', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  await expect(kart(page).getByText('Bu alan zorunlu.')).toHaveCount(5)

  // Teslim yüklemeden önce olamaz; sayı olmayan navlun kabul edilmez.
  await kart(page).getByLabel('Çekici').selectOption({ label: '06 DRS 723' })
  await kart(page).getByLabel('Sürücü', { exact: true }).selectOption({ label: 'Emre Arslan' })
  await yukDoldur(yukKutusu(page, 1), { ...ege, navlun: 'bin lira', teslimTarihi: '2020-01-01' })
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page).getByText('Teslim, yüklemeden önce olamaz.')).toBeVisible()
  await expect(kart(page).getByText('Geçerli bir sayı yazın.')).toBeVisible()
  await expect(kart(page).getByText('Bu alan zorunlu.')).toHaveCount(0)
  await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
  await page.getByRole('button', { name: 'Değişiklikleri sil ve kapat' }).click()
  await expect(page.getByText('Henüz sefer eklenmedi')).toBeVisible()
})

test('dorse kapasitesi aşılırsa uyarır ama kaydı engellemez', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await ornekSeferAc(page)
  await expect(kart(page).getByTestId('dorse-uyari')).toHaveCount(0)
  await yukKutusu(page, 2).getByLabel('Palet', { exact: true }).fill('20')
  await yukKutusu(page, 2).getByLabel('LDM', { exact: true }).fill('8,5')
  await expect(kart(page).getByTestId('dorse-uyari')).toContainText('Dorse kapasitesi aşıldı')
  await expect(kart(page).getByTestId('sefer-ozet')).toContainText('34 / 33')
  await expect(kart(page).getByTestId('sefer-ozet')).toContainText('14,10 / 13,60')
  await kaydet(page)
  await expect(detay(page)).toContainText('34 / 33 palet · 14,10 LDM')
})

test('sefer düzenlenir: yük çıkarılır ve eklenir, numara değişmez; durum ayrıntıdan değişir', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await ornekSeferAc(page)
  await kaydet(page)
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Seferi düzenle · SF-1001' })).toBeVisible()
  // Kayıtlı değerler forma geri gelir.
  await expect(yukKutusu(page, 1).getByLabel(/^Navlun/)).toHaveValue('2650')
  await expect(yukKutusu(page, 1).getByLabel('LDM', { exact: true })).toHaveValue('5,6')
  await expect(kart(page).getByLabel(/^Kur/)).toHaveValue('36')
  await expect(kart(page).getByLabel('Çekici')).toHaveValue(/.+/)
  await kart(page).getByRole('button', { name: 'Yük 2 sil' }).click()
  await expect(yukKutusu(page, 2)).toHaveCount(0)
  await yukKutusu(page, 1).getByLabel(/^Navlun/).fill('3000')
  await kart(page).getByRole('button', { name: 'Yük Ekle' }).click()
  // Yeni yük, öncekinin güzergâhıyla başlar.
  await expect(yukKutusu(page, 2).getByLabel('Yükleme yeri')).toHaveValue('Ankara')
  await expect(yukKutusu(page, 2).getByLabel('Teslim yeri')).toHaveValue('Rotterdam')
  await yukDoldur(yukKutusu(page, 2), { musteri: 'Anadolu Seramik', yukleme: 'Bolu', teslim: 'Köln', navlun: '900', palet: '4' })
  await kaydet(page)
  const d = detay(page)
  await expect(d.getByRole('heading', { name: 'SF-1001' })).toBeVisible()
  for (const m of ['Ankara → Köln', '18 / 33 palet', '€ 3.000', 'Bolu → Köln', '€ 900', '€ 3.900']) await expect(d).toContainText(m)
  await expect(d).not.toContainText('Eskişehir')
  await expect(d.getByTestId('net-kar')).toContainText('€ 170')

  await d.getByLabel('Seferin durumu').selectOption({ label: 'Yolda' })
  await expect(seferSatirlari(page)).toContainText('Yolda')
  await expect(page.getByTestId('sefer-yolda').locator('.v')).toHaveText('1')
  await expect(page.getByRole('tab', { name: 'Yolda · 1' })).toBeVisible()
  await page.reload()
  await expect(seferSatirlari(page)).toContainText('Yolda')
  await expect(seferSatirlari(page)).toContainText('€ 3.900')
})

test('kaydedilmemiş değişiklik varken form kapatılmak istenirse sorar', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await yukKutusu(page, 1).getByLabel('Yükleme yeri').fill('Ankara')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('button', { name: 'Düzenlemeye dön' }).click()
  await expect(yukKutusu(page, 1).getByLabel('Yükleme yeri')).toHaveValue('Ankara')
})

test('tedarikçi araçlı sefer: alış navlunu kârdan düşer', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await kart(page).getByRole('button', { name: 'Tedarikçi aracı' }).click()
  await expect(kart(page).getByLabel('Çekici')).toHaveCount(0)
  await kart(page).getByLabel('Tedarikçi', { exact: true }).selectOption({ label: 'Öz-Yol Nakliyat' })
  // Müşteriler tedarikçi listesinde, tedarikçi müşteri listesinde görünmez.
  await expect(kart(page).getByLabel('Tedarikçi', { exact: true }).locator('option')).toHaveText(['Seçin…', 'Öz-Yol Nakliyat'])
  await expect(yukKutusu(page, 1).getByLabel('Müşteri').locator('option')).toHaveText(['Seçin…', 'Anadolu Seramik', 'Ege Tekstil A.Ş.'])
  await kart(page).getByLabel('Plaka').fill('35ozy35')
  await kart(page).getByLabel('Sürücü adı').fill('Hasan Çelik')
  await kart(page).getByLabel('Tedarikçiye ödenecek navlun').fill('30.000')
  await yukDoldur(yukKutusu(page, 1), { musteri: 'Ege Tekstil A.Ş.', yukleme: 'İzmir', teslim: 'Ankara', navlun: '41.500' })
  await expect(kart(page).getByTestId('sefer-ozet')).toContainText('₺ 11.500')
  await kaydet(page)
  const d = detay(page)
  for (const m of ['Öz-Yol Nakliyat', '35 OZY 35', 'Hasan Çelik', 'Tedarikçi navlunu', '₺ 30.000', '₺ 41.500']) await expect(d).toContainText(m)
  await expect(d.getByTestId('net-kar')).toContainText('₺ 11.500')
  for (const m of ['Tedarikçi', 'Öz-Yol Nakliyat · 35 OZY 35', 'Hasan Çelik', '₺ 41.500', '₺ 11.500']) await expect(seferSatirlari(page)).toContainText(m)
})

test('sefer silinir, Silinenler\'de görünür ve geri alınır; silinen sefer hesaba girmez', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await ornekSeferAc(page)
  await kaydet(page)
  await detay(page).getByRole('button', { name: 'Seferi sil' }).click()
  await detay(page).getByRole('button', { name: 'Vazgeç' }).click()
  await expect(seferSatirlari(page)).toHaveCount(1)
  await detay(page).getByRole('button', { name: 'Seferi sil' }).click()
  await detay(page).getByRole('button', { name: 'Evet, sil' }).click()
  await expect(page.getByText('Henüz sefer eklenmedi')).toBeVisible()
  await expect(detay(page)).toHaveCount(0)
  await expect(page.getByTestId('sefer-hazirlik').locator('.v')).toHaveText('0')
  await page.getByRole('button', { name: 'Silinenler · 1' }).click()
  await expect(seferSatirlari(page)).toContainText('SF-1001')
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await expect(detay(page)).toContainText('Bu sefer silinmiş.')
  await expect(detay(page).getByRole('button', { name: 'Düzenle' })).toHaveCount(0)
  await detay(page).getByRole('button', { name: 'Seferi geri al' }).click()
  await expect(page.getByText('Silinmiş sefer yok')).toBeVisible()
  await page.getByRole('button', { name: 'Silinenler', exact: true }).click()
  await expect(seferSatirlari(page)).toContainText('SF-1001')
  // Silinen seferin numarası yeniden kullanılmaz: sıradaki SF-1002 olur.
  await ornekSeferAc(page)
  await kaydet(page)
  await expect(detay(page).getByRole('heading', { name: 'SF-1002' })).toBeVisible()
})

test('kaydedilen sefer panoya, Filo ve Sürücüler ekranına yansır', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await ornekSeferAc(page)
  await kart(page).getByLabel('Durum').selectOption({ label: 'Yolda' })
  await kaydet(page)
  await git(page, 'Filo')
  await expect(page.getByRole('row', { name: /06 DRS 723/ })).toContainText('Seferde')
  await expect(page.getByRole('row', { name: /06 DRS 723/ })).toContainText('SF-1001')
  await expect(page.getByRole('row', { name: /06 DRS 724/ })).toContainText('Seferde')
  await git(page, 'Sürücüler')
  await expect(page.getByRole('row', { name: /Emre Arslan/ })).toContainText('Seferde')
  await git(page, 'Cariler')
  await expect(page.getByRole('row', { name: /Ege Tekstil/ })).toBeVisible()
  await git(page, 'Ana Pano')
  await expect(page.getByTestId('guncel-seferler')).toContainText('SF-1001')
  await expect(page.getByTestId('guncel-seferler')).toContainText('Ankara → Rotterdam')
})

test('görüntüleyici seferleri görür ama ekleyemez, değiştiremez, silemez', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await ornekSeferAc(page)
  await kaydet(page)
  await davetleKatil(page, 'Görüntüleyici', { adSoyad: 'Gül Gören', eposta: 'gul@aras.test' })
  await git(page, 'Seferler')
  await expect(seferSatirlari(page)).toContainText('SF-1001')
  await expect(page.getByRole('button', { name: 'Yeni Sefer' })).toHaveCount(0)
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  const d = detay(page)
  await expect(d.getByTestId('net-kar')).toContainText('€ 1.120')
  await expect(d.getByRole('button', { name: 'Düzenle' })).toHaveCount(0)
  await expect(d.getByRole('button', { name: 'Seferi sil' })).toHaveCount(0)
  await expect(d.getByLabel('Seferin durumu')).toHaveCount(0)
})

test('operasyon sefer ekler; deneme süresi biten firma yalnızca görür', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await davetleKatil(page, 'Operasyon', { adSoyad: 'Okan Operasyon', eposta: 'okan@aras.test' })
  await git(page, 'Seferler')
  await ornekSeferAc(page)
  await kaydet(page)
  await expect(seferSatirlari(page)).toContainText('SF-1001')
  await denemeyiBitir(page)
  await git(page, 'Seferler')
  await expect(seferSatirlari(page)).toContainText('SF-1001')
  await expect(page.getByRole('button', { name: 'Yeni Sefer' })).toHaveCount(0)
  await page.getByRole('button', { name: 'SF-1001 numaralı seferi aç' }).click()
  await expect(detay(page).getByRole('button', { name: 'Düzenle' })).toHaveCount(0)
})

test('firmalar birbirinin seferini görmez; her firmanın numarası kendi 1001\'inden başlar', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await ornekSeferAc(page)
  await kaydet(page)
  await cikisYap(page)
  await kayitOl(page, banu)
  await git(page, 'Seferler')
  await expect(page.getByText('Henüz sefer eklenmedi')).toBeVisible()
  await expect(page.getByText('SF-1001')).toHaveCount(0)
  // Başka firmanın carisi, aracı, sürücüsü bu firmanın formunda görünmez.
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await expect(kart(page).getByLabel('Çekici').locator('option')).toHaveText(['Seçin…'])
  await expect(yukKutusu(page, 1).getByLabel('Müşteri').locator('option')).toHaveText(['Seçin…'])
  await expect(kart(page)).toContainText('Önce Cariler ekranından müşteri ekleyin.')
  await expect(kart(page)).toContainText('Önce Filo ekranından çekici ekleyin.')
  await expect(kart(page)).toContainText('Önce Sürücüler ekranından sürücü ekleyin.')
  await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
  await cikisYap(page)
  await girisYap(page)
  await git(page, 'Seferler')
  await expect(seferSatirlari(page)).toContainText('SF-1001')
})

test('örnek veride yeni sefer eklenir; sayfa yenilenince örnek veri baştaki haline döner', async ({ page }) => {
  await page.goto('/demo/seferler')
  await expect(page.getByRole('tab', { name: 'Tümü · 131' })).toBeVisible()
  await page.getByRole('button', { name: 'Yeni Sefer' }).click()
  await kart(page).getByLabel('Çekici').selectOption({ label: '34 XYZ 890' })
  await kart(page).getByLabel('Sürücü', { exact: true }).selectOption({ label: 'Emre Arslan' })
  await yukDoldur(yukKutusu(page, 1), { musteri: 'Ege Gıda', yukleme: 'Manisa', teslim: 'Hopa Limanı', navlun: '55000', teslimTarihi: '2027-01-05' })
  await kaydet(page)
  await expect(page.getByRole('tab', { name: 'Tümü · 132' })).toBeVisible()
  await expect(detay(page)).toContainText('Manisa → Hopa Limanı')
  await page.getByRole('searchbox').fill('hopa limanı')
  await expect(seferSatirlari(page)).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Tümü · 131' })).toBeVisible()
})

test('ayrıntı paneli Escape ve kapat düğmesiyle kapanır; seçili satır işaretlenir', async ({ page }) => {
  await page.goto('/demo/seferler')
  const dugme = page.getByRole('button', { name: 'S-2412 numaralı seferi aç' })
  await dugme.click()
  await expect(dugme).toHaveAttribute('aria-expanded', 'true')
  for (const m of ['İstanbul → Münih', '34 ABC 123 / 34 DRS 456', 'Mehmet Yılmaz', 'Aras Tekstil', '€ 3.400', '€ 1.300', '€ 450', '€ 500']) await expect(detay(page)).toContainText(m)
  await expect(detay(page).getByTestId('net-kar')).toContainText('€ 1.150')
  // Ladelist ve CMR açılır (ayrıntısı evrak.spec.ts'te); Yükleme Planı bir sonraki adımda eklenecek, şimdilik pasif.
  for (const ad of ['Ladelist', 'CMR (1)']) await expect(detay(page).getByRole('button', { name: ad })).toBeEnabled()
  await expect(detay(page).getByRole('button', { name: 'Yükleme Planı' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(detay(page)).toHaveCount(0)
  // Satırın herhangi bir yerine tıklamak da açar.
  await seferSatirlari(page).nth(2).click()
  await expect(detay(page).getByRole('heading', { name: 'S-2410' })).toBeVisible()
  await expect(detay(page)).toContainText('İçindeki Yükler · 3')
  await detay(page).getByRole('button', { name: 'Sefer ayrıntısını kapat' }).click()
  await expect(detay(page)).toHaveCount(0)
})

test.describe('geniş ekran düzeni', () => {
  for (const genislik of [1440, 1400]) {
    test(`${genislik} pikselde ayrıntı listenin sağında durur; liste sütunları kesilmez`, async ({ page }) => {
      await page.setViewportSize({ width: genislik, height: 900 })
      await page.goto('/demo/seferler')
      await expect(seferSatirlari(page)).toHaveCount(8)
      await yanaTasmaz(page, ['.sefer-liste .tablo'])
      await page.getByRole('button', { name: 'S-2412 numaralı seferi aç' }).click()
      const [liste, panel] = [await page.locator('.sefer-liste').boundingBox(), await detay(page).boundingBox()]
      expect(panel!.x).toBeGreaterThanOrEqual(liste!.x + liste!.width)
      expect(panel!.x + panel!.width).toBeLessThanOrEqual(genislik)
      await yanaTasmaz(page, ['.sefer-liste .tablo', '[data-testid=sefer-detay]'])
      // Navlun sütunu (en sağdaki) tümüyle listenin içinde.
      const navlun = await seferSatirlari(page).first().locator('td.r').boundingBox()
      expect(navlun!.x + navlun!.width).toBeLessThanOrEqual(liste!.x + liste!.width + 1)
    })
  }
  for (const genislik of [1399, 1100, 768]) {
    test(`${genislik} pikselde sayfa ve liste yana taşmaz; ayrıntı ekranın sağında açılır`, async ({ page }) => {
      await page.setViewportSize({ width: genislik, height: 900 })
      await page.goto('/demo/seferler')
      await expect(seferSatirlari(page)).toHaveCount(8)
      await yanaTasmaz(page, ['.sefer-liste .tablo'])
      await page.getByRole('button', { name: 'S-2412 numaralı seferi aç' }).click()
      const panel = await detay(page).boundingBox()
      expect(Math.round(panel!.x + panel!.width)).toBe(genislik)
      await yanaTasmaz(page, ['.sefer-liste .tablo', '[data-testid=sefer-detay]'])
      await detay(page).getByRole('button', { name: 'Sefer ayrıntısını kapat' }).click()
      await expect(detay(page)).toHaveCount(0)
    })
  }
  for (const yol of ['', '/seferler', '/cariler', '/filo', '/suruculer']) {
    test(`tablet (768 piksel) /demo${yol}: üst menü sayfayı taşırmaz`, async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 })
      await page.goto(`/demo${yol}`)
      await expect(page.getByRole('navigation', { name: 'Ana menü' })).toBeVisible()
      await yanaTasmaz(page, [])
    })
  }
})

test.describe('telefon (390 piksel)', () => {
  test.use({ viewport: TELEFON })

  test('liste yana taşmaz; sefer no, güzergâh, araç, navlun ve kâr görünür', async ({ page }) => {
    await page.goto('/demo/seferler')
    await expect(seferSatirlari(page)).toHaveCount(8)
    await yanaTasmaz(page, ['.sefer-liste .tablo'])
    const ilk = seferSatirlari(page).first()
    for (const m of ['S-2412', 'İstanbul → Münih', 'Yurtdışı', 'Aras Tekstil', '34 ABC 123 · Mehmet Yılmaz', '€ 3.400', '€ 1.150', 'Yolda']) await expect(ilk.getByText(m, { exact: false }).first()).toBeVisible()
    const kutu = await ilk.locator('td.r').boundingBox()
    expect(kutu!.x + kutu!.width).toBeLessThanOrEqual(TELEFON.width)
  })

  test('ayrıntı ekranı kaplar, yana taşmaz; düğmelere dikey kaydırmayla ulaşılır', async ({ page }) => {
    await page.goto('/demo/seferler')
    await page.getByRole('button', { name: 'S-2410 numaralı seferi aç' }).click()
    const panel = await detay(page).boundingBox()
    expect(panel!.x).toBe(0)
    expect(panel!.width).toBe(TELEFON.width)
    await yanaTasmaz(page, ['[data-testid=sefer-detay]'])
    const sil = detay(page).getByRole('button', { name: 'Seferi sil' })
    await sil.scrollIntoViewIfNeeded()
    await expect(sil).toBeInViewport({ ratio: 1 })
    const k = await sil.boundingBox()
    expect(k!.x).toBeGreaterThanOrEqual(0)
    expect(k!.x + k!.width).toBeLessThanOrEqual(TELEFON.width)
    expect(await page.evaluate(() => window.scrollX)).toBe(0)
  })

  test('form ekrana sığar; iki yüklü sefer telefondan kaydedilir', async ({ page }) => {
    await kayitOl(page)
    const menu = async (ad: string) => { await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: ad }).click() }
    for (const [sayfa, dugme, etiket, deger, tur] of [['Cariler', 'Yeni Cari', 'Ünvan', 'Ege Tekstil A.Ş.', ''], ['Cariler', 'Yeni Cari', 'Ünvan', 'Anadolu Seramik', ''],
      ['Filo', 'Yeni Araç', 'Plaka', '06 DRS 723', ''], ['Filo', 'Yeni Araç', 'Plaka', '06 DRS 724', 'Dorse'], ['Sürücüler', 'Yeni Sürücü', 'Ad soyad', 'Emre Arslan', '']]) {
      await menu(sayfa)
      await page.getByRole('button', { name: dugme }).click()
      if (tur) await kart(page).getByRole('button', { name: tur, exact: true }).click()
      await kart(page).getByLabel(etiket).fill(deger)
      await kaydet(page)
    }
    await menu('Seferler')
    await ornekSeferAc(page)
    await kartSigar(page)
    await expect(kart(page).getByTestId('sefer-ozet')).toContainText('€ 1.120')
    await kaydet(page)
    await expect(detay(page).getByRole('heading', { name: 'SF-1001' })).toBeVisible()
    await expect(detay(page).getByTestId('net-kar')).toContainText('€ 1.120')
    await yanaTasmaz(page, ['[data-testid=sefer-detay]'])
    await detay(page).getByRole('button', { name: 'Sefer ayrıntısını kapat' }).click()
    await expect(seferSatirlari(page)).toContainText('SF-1001')
    await yanaTasmaz(page, ['.sefer-liste .tablo'])
  })
})

test('kur noktayla yazılırsa ondalık okunur; belge bilgileri yazarken kapanmaz; süzgeç değişince ayrıntı kapanır', async ({ page }) => {
  await kayitOl(page)
  await hazirla(page)
  await ornekSeferAc(page)
  await kart(page).getByLabel(/^Kur/).fill('36.525')
  const yuk1 = yukKutusu(page, 1)
  await yuk1.getByText('CMR ve Ladelist bilgileri').click()
  await yuk1.getByLabel('Gönderici', { exact: true }).fill('E')
  await yuk1.getByLabel('Gönderici', { exact: true }).fill('')
  await expect(yuk1.getByLabel('Gönderici', { exact: true })).toBeVisible()
  await yuk1.getByLabel('Gönderici', { exact: true }).fill('Ege Tekstil A.Ş.')
  await yuk1.getByLabel('Alıcı', { exact: true }).fill('Holland Textiles BV')
  await yuk1.getByLabel('Malın cinsi').fill('Kumaş')
  await kaydet(page)
  await expect(detay(page)).toContainText('Kumaş · Holland Textiles BV')
  await detay(page).getByRole('button', { name: 'Düzenle' }).click()
  await expect(kart(page).getByLabel(/^Kur/)).toHaveValue('36,525')
  await expect(yukKutusu(page, 1).getByLabel('Alıcı', { exact: true })).toHaveValue('Holland Textiles BV')
  await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
  await expect(detay(page)).toBeVisible()
  await page.getByRole('tab', { name: 'Yolda · 0' }).click()
  await expect(detay(page)).toHaveCount(0)
  await expect(page.getByText('Sefer bulunamadı')).toBeVisible()
  // Süzgeç açıkken eklenen sefer yine de görünür: kayıttan sonra süzgeçler sıfırlanır.
  await ornekSeferAc(page)
  await kaydet(page)
  await expect(detay(page).getByRole('heading', { name: 'SF-1002' })).toBeVisible()
  await expect(seferSatirlari(page)).toHaveCount(2)
})
