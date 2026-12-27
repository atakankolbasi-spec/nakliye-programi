import { test, expect, type Page } from '@playwright/test'
import { denemeyiBitir, dikeyKaydir, kartSigar, TELEFON, yanaTasmaz, yataydaIcinde } from './telefon'
import { cikisYap, davetleKatil, girisYap, kayitOl } from './yardimci'

const banu = { adSoyad: 'Banu Batum', firmaAdi: 'Batum Lojistik', eposta: 'banu@batum.test', sifre: 'gizli-sifre' }

const suruculereGit = async (page: Page) => {
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: 'Sürücüler' }).click()
  await expect(page.getByRole('heading', { name: 'Sürücüler', level: 1 })).toBeAttached()
}
const kart = (page: Page) => page.getByRole('dialog')
const satir = (page: Page, ad: string | RegExp) => page.getByRole('row', { name: ad })
const satirlar = (page: Page) => page.locator('tbody tr')
const kpi = (page: Page, id: string) => page.getByTestId(id).locator('.v')

async function surucuEkle(page: Page, ad: string, ek: Record<string, string> = {}) {
  await page.getByRole('button', { name: 'Yeni Sürücü' }).click()
  await kart(page).getByLabel('Ad soyad').fill(ad)
  for (const [etiket, deger] of Object.entries(ek)) await kart(page).getByLabel(etiket, { exact: true }).fill(deger)
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toHaveCount(0)
}

test('yeni sürücü eklenir, listede görünür ve sayfa yenilenince durur', async ({ page }) => {
  await kayitOl(page)
  await suruculereGit(page)
  await expect(page.getByText('Henüz sürücü eklenmedi')).toBeVisible()

  await page.getByRole('button', { name: 'İlk sürücüyü ekle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Yeni sürücü' })).toBeVisible()
  await expect(kart(page).getByText('Yalnızca ad soyad zorunludur.')).toBeVisible()
  await kart(page).getByLabel('Ad soyad').fill('  Mehmet   Yılmaz ')
  await kart(page).getByLabel('Telefon').fill('0532 555 01 44')
  await kart(page).getByLabel('TC kimlik no').fill('100 000 001 46')
  await kart(page).getByLabel('Ehliyet no').fill('E-445566')
  await kart(page).getByLabel('Not').fill('Yurt dışına çıkar.')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toHaveCount(0)

  const yeni = satir(page, /Mehmet Yılmaz/)
  await expect(yeni).toContainText('0532 555 01 44')
  await expect(yeni).toContainText('Müsait')
  // Kimlik numarası listede görünmez.
  await expect(yeni).not.toContainText('10000000146')
  await expect(kpi(page, 'toplam-surucu')).toHaveText('1')
  await expect(kpi(page, 'musait-surucu')).toHaveText('1')
  await expect(kpi(page, 'seferde-surucu')).toHaveText('0')
  await expect(page.getByTestId('en-cok-sefer')).toContainText('seferler girilince dolar')

  await page.reload()
  await page.getByRole('button', { name: 'Mehmet Yılmaz adlı sürücüyü görüntüle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Sürücü bilgileri' })).toBeVisible()
  await expect(kart(page).getByLabel('Ad soyad')).toHaveValue('Mehmet Yılmaz')
  await expect(kart(page).getByLabel('Ad soyad')).not.toBeEditable()
  await expect(kart(page).getByLabel('TC kimlik no')).toHaveValue('10000000146')
  await expect(kart(page).getByLabel('Ehliyet no')).toHaveValue('E-445566')
  await expect(kart(page).getByLabel('Not')).toHaveValue('Yurt dışına çıkar.')
  await expect(kart(page).getByRole('button', { name: 'Kaydet' })).toHaveCount(0)
})

test('eksik ve hatalı alanlar kaydedilmez, hatası alanın altında yazar', async ({ page }) => {
  await kayitOl(page)
  await suruculereGit(page)
  await page.getByRole('button', { name: 'Yeni Sürücü' }).click()
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page).getByText('Ad soyad en az 2 karakter olmalı.')).toBeVisible()
  await expect(kart(page).getByLabel('Ad soyad')).toHaveAttribute('aria-invalid', 'true')
  await kart(page).getByLabel('Ad soyad').fill('Ali Kaya')
  await kart(page).getByLabel('TC kimlik no').fill('12345')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page).getByText('TC kimlik no 11 rakam olmalı.')).toBeVisible()
  await expect(kart(page)).toBeVisible()
  await kart(page).getByLabel('TC kimlik no').fill('')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(satirlar(page)).toHaveCount(1)
})

test('sürücü düzenlenir, silinir ve silinenlerden geri alınır; arama listeyi daraltır', async ({ page }) => {
  await kayitOl(page)
  await suruculereGit(page)
  await surucuEkle(page, 'Mehmet Yılmaz', { Telefon: '0532 555 01 44' })
  await surucuEkle(page, 'Ali Kaya', { Telefon: '0533 555 01 02' })
  await surucuEkle(page, 'Çağan Öztürk')
  await expect(satirlar(page).locator('th b')).toHaveText(['Ali Kaya', 'Çağan Öztürk', 'Mehmet Yılmaz'])

  await page.getByRole('button', { name: 'Ali Kaya adlı sürücüyü düzenle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Sürücüyü düzenle' })).toBeVisible()
  await kart(page).getByLabel('Telefon').fill('0544 555 01 09')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(satir(page, /Ali Kaya/)).toContainText('0544 555 01 09')

  await page.getByLabel('Ad, telefon ara…').fill('ozturk')
  await expect(satirlar(page)).toHaveCount(1)
  await page.getByLabel('Ad, telefon ara…').fill('5550144')
  await expect(satir(page, /Mehmet Yılmaz/)).toBeVisible()
  await expect(satirlar(page)).toHaveCount(1)
  await page.getByLabel('Ad, telefon ara…').fill('olmayan')
  await expect(page.getByText('Aramanıza uyan sürücü yok')).toBeVisible()
  await page.getByLabel('Ad, telefon ara…').fill('')

  await page.getByRole('button', { name: 'Ali Kaya adlı sürücüyü sil' }).click()
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(satirlar(page)).toHaveCount(3)
  await page.getByRole('button', { name: 'Ali Kaya adlı sürücüyü sil' }).click()
  await page.getByRole('button', { name: 'Evet, sil' }).click()
  await expect(satirlar(page)).toHaveCount(2)
  await expect(kpi(page, 'toplam-surucu')).toHaveText('2')

  await page.getByRole('button', { name: /Silinenler · 1/ }).click()
  await expect(satirlar(page)).toHaveCount(1)
  await expect(page.getByRole('button', { name: /adlı sürücüyü düzenle/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Ali Kaya adlı sürücüyü geri al' }).click()
  await expect(page.getByText('Silinmiş sürücü yok')).toBeVisible()
  await page.getByRole('button', { name: /Silinenler/ }).click()
  await page.reload()
  await expect(satirlar(page)).toHaveCount(3)
})

test('firma ayrımı: bir firma diğerinin sürücülerini görmez', async ({ page }) => {
  await kayitOl(page)
  await suruculereGit(page)
  await surucuEkle(page, 'Mehmet Yılmaz', { 'TC kimlik no': '10000000146' })
  await cikisYap(page)

  await kayitOl(page, banu)
  await suruculereGit(page)
  await expect(page.getByText('Henüz sürücü eklenmedi')).toBeVisible()
  await expect(page.getByText('Mehmet Yılmaz')).toHaveCount(0)
  await surucuEkle(page, 'Bora Batum')
  await expect(satirlar(page)).toHaveCount(1)
  await cikisYap(page)

  await girisYap(page)
  await suruculereGit(page)
  await expect(satirlar(page)).toHaveCount(1)
  await expect(satir(page, /Mehmet Yılmaz/)).toBeVisible()
  await expect(page.getByText('Bora Batum')).toHaveCount(0)
})

test('görüntüleyici sürücüleri görür ama kimlik numaralarını göremez; ekleyemez, değiştiremez, silemez', async ({ page }) => {
  await kayitOl(page)
  await suruculereGit(page)
  await surucuEkle(page, 'Mehmet Yılmaz', { Telefon: '0532 555 01 44', 'TC kimlik no': '10000000146', 'Ehliyet no': 'E-445566' })
  await davetleKatil(page, 'Görüntüleyici', { adSoyad: 'Gül Aras', eposta: 'gul@aras.test' })
  await suruculereGit(page)

  await expect(satir(page, /Mehmet Yılmaz/)).toContainText('0532 555 01 44')
  await expect(page.getByRole('button', { name: 'Yeni Sürücü' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /adlı sürücüyü düzenle/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /adlı sürücüyü sil/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'Mehmet Yılmaz adlı sürücüyü görüntüle' }).click()
  await expect(kart(page).getByLabel('Ad soyad')).toHaveValue('Mehmet Yılmaz')
  await expect(kart(page).getByLabel('Ad soyad')).not.toBeEditable()
  await expect(kart(page).getByLabel('TC kimlik no')).toHaveCount(0)
  await expect(kart(page).getByLabel('Ehliyet no')).toHaveCount(0)
  await expect(kart(page).getByText('Kimlik ve ehliyet numarasını yalnızca yönetici ve operasyon görür.')).toBeVisible()
  await expect(kart(page).getByRole('button', { name: 'Kaydet' })).toHaveCount(0)
  await expect(kart(page).getByRole('button', { name: 'Düzenle' })).toHaveCount(0)
  // Numara sayfanın hiçbir yerinde yok.
  expect(await page.content()).not.toContain('10000000146')
  expect(await page.content()).not.toContain('E-445566')
})

test('operasyon kullanıcısı sürücü ekler, kimlik bilgisini görür ve düzenler', async ({ page }) => {
  await kayitOl(page)
  await suruculereGit(page)
  await surucuEkle(page, 'Mehmet Yılmaz', { 'TC kimlik no': '10000000146' })
  await davetleKatil(page, 'Operasyon', { adSoyad: 'Ayşe Aras', eposta: 'ayse@aras.test' })
  await suruculereGit(page)
  await page.getByRole('button', { name: 'Mehmet Yılmaz adlı sürücüyü düzenle' }).click()
  await expect(kart(page).getByLabel('TC kimlik no')).toHaveValue('10000000146')
  await kart(page).getByLabel('Ehliyet no').fill('E-778899')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await surucuEkle(page, 'Ali Kaya')
  await expect(satirlar(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Mehmet Yılmaz adlı sürücüyü görüntüle' }).click()
  await expect(kart(page).getByLabel('Ehliyet no')).toHaveValue('E-778899')
})

test('deneme süresi biten firma sürücülerini görür ama değiştiremez; yönetici kimliği yine görür', async ({ page }) => {
  await kayitOl(page)
  await suruculereGit(page)
  await surucuEkle(page, 'Mehmet Yılmaz', { 'TC kimlik no': '10000000146' })
  await denemeyiBitir(page)
  await expect(satir(page, /Mehmet Yılmaz/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Yeni Sürücü' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /adlı sürücüyü düzenle/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /adlı sürücüyü sil/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mehmet Yılmaz adlı sürücüyü görüntüle' }).click()
  await expect(kart(page).getByLabel('TC kimlik no')).toHaveValue('10000000146')
  await expect(kart(page).getByRole('button', { name: 'Düzenle' })).toHaveCount(0)
})

test('örnek veri: sürücü durumları seferlerden gelir; durum süzgeci listeyi daraltır', async ({ page }) => {
  await page.goto('/demo/suruculer')
  await expect(kpi(page, 'toplam-surucu')).toHaveText('12')
  await expect(kpi(page, 'musait-surucu')).toHaveText('9')
  await expect(kpi(page, 'seferde-surucu')).toHaveText('3')
  await expect(page.getByTestId('seferde-surucu')).toContainText('3 açık seferde')
  await expect(page.getByTestId('en-cok-sefer').locator('.v')).not.toHaveText('—')
  await expect(page.getByTestId('en-cok-sefer')).toContainText(/\d+ sefer/)
  await expect(satirlar(page)).toHaveCount(10)
  await expect(page.getByText('12 sürücüden 1–10 arası gösteriliyor')).toBeVisible()

  const mehmet = satir(page, /Mehmet Yılmaz/)
  await expect(mehmet).toContainText('Seferde')
  await expect(mehmet).toContainText('S-2412')
  await expect(mehmet).toContainText('İstanbul → Münih')

  await page.getByRole('group', { name: 'Durum' }).getByRole('button', { name: /Seferde/ }).click()
  await expect(satirlar(page)).toHaveCount(3)
  await page.getByRole('group', { name: 'Durum' }).getByRole('button', { name: /Müsait/ }).click()
  await expect(satirlar(page)).toHaveCount(9)
  await expect(page.getByText('Mehmet Yılmaz')).toHaveCount(0)
  await page.getByRole('group', { name: 'Durum' }).getByRole('button', { name: /Tümü/ }).click()
  await page.getByRole('button', { name: 'Sonraki sayfa' }).click()
  await expect(satirlar(page)).toHaveCount(2)

  await surucuEkle(page, 'Deneme Sürücü')
  await expect(kpi(page, 'toplam-surucu')).toHaveText('13')
  await page.reload()
  await expect(kpi(page, 'toplam-surucu')).toHaveText('12')
})

test.describe('390 piksel telefon', () => {
  test.use({ viewport: TELEFON })

  test('liste yana taşmaz; sil düğmesi yalnızca dikey kaydırmayla tümüyle görünür ve çalışır', async ({ page }) => {
    const uzun = 'Abdurrahman Gazi Karaosmanoğlu Çelikkanat'
    const bitisik = 'Muhammedmustafaabdülkadirhüseyinoğulları'
    await kayitOl(page)
    await suruculereGit(page)
    await surucuEkle(page, uzun, { Telefon: '0532 555 01 44' })
    await surucuEkle(page, bitisik, { Telefon: '+90 (532) 555 01 45 / dahili 12' })
    for (const ad of ['Ali Kaya', 'Murat Şahin', 'Emre Arslan', 'Osman Polat']) await surucuEkle(page, ad)
    await expect(satirlar(page)).toHaveCount(6)
    await yanaTasmaz(page, ['.tablo', '.fbar', '.k4'])
    for (const dugme of await page.locator('tbody .isl button').all()) await yataydaIcinde(dugme, (await dugme.getAttribute('aria-label')) ?? 'düğme')
    for (const rozet of await page.locator('tbody .dr').all()) await yataydaIcinde(rozet, 'durum rozeti')
    await yataydaIcinde(page.getByRole('button', { name: 'Yeni Sürücü' }), 'Yeni Sürücü')
    // Telefonda telefon numarası adın altında yazar.
    await expect(satir(page, new RegExp(uzun)).locator('small.dar-goster')).toHaveText('0532 555 01 44')
    await expect(satir(page, new RegExp(uzun)).locator('small.dar-goster')).toBeVisible()

    const sil = page.getByRole('button', { name: `${bitisik} adlı sürücüyü sil` })
    await dikeyKaydir(page, sil)
    await yataydaIcinde(sil, 'sil düğmesi')
    await sil.click({ trial: true })
    await sil.click()
    await yataydaIcinde(page.getByRole('button', { name: 'Evet, sil' }), 'Evet, sil')
    await yataydaIcinde(page.getByRole('button', { name: 'Vazgeç' }), 'Vazgeç')
    await yanaTasmaz(page, ['.tablo'])
    await page.getByRole('button', { name: 'Evet, sil' }).click()
    await expect(satirlar(page)).toHaveCount(5)
    await page.getByRole('button', { name: /Silinenler/ }).click()
    await yataydaIcinde(page.getByRole('button', { name: `${bitisik} adlı sürücüyü geri al` }), 'geri al')
    await yanaTasmaz(page, ['.tablo'])
  })

  test('telefonda sürücü eklenir ve kalıcıdır; kart ekranı kaplar, yana taşmaz', async ({ page }) => {
    await kayitOl(page)
    await suruculereGit(page)
    await page.getByRole('button', { name: 'İlk sürücüyü ekle' }).click()
    await kartSigar(page)
    await kart(page).getByLabel('Ad soyad').fill('Mehmet Yılmaz')
    await kart(page).getByLabel('Telefon').fill('0532 555 01 44')
    await kart(page).getByLabel('TC kimlik no').fill('10000000146')
    await kart(page).getByRole('button', { name: 'Kaydet' }).click()
    await expect(kart(page)).toHaveCount(0)
    await page.reload()
    await expect(satir(page, /Mehmet Yılmaz/)).toContainText('Müsait')
    await page.getByRole('button', { name: 'Mehmet Yılmaz adlı sürücüyü görüntüle' }).click()
    await kartSigar(page)
    await expect(kart(page).getByLabel('TC kimlik no')).toHaveValue('10000000146')
  })

  test('örnek veri listesi telefonda yana taşmaz', async ({ page }) => {
    await page.goto('/demo/suruculer')
    await expect(satirlar(page)).toHaveCount(10)
    await yanaTasmaz(page, ['.tablo', '.fbar', '.k4'])
    for (const dugme of await page.locator('tbody .isl button').all()) await yataydaIcinde(dugme, 'işlem düğmesi')
  })
})

for (const [ortam, ekran] of [['masaüstü', { width: 1280, height: 800 }], ['390 piksel telefon', TELEFON]] as const) {
  test.describe(`kart odağı ve vazgeçme uyarısı · ${ortam}`, () => {
    test.use({ viewport: ekran })
    const masaustu = ekran.width > 700
    const uyari = (page: Page) => page.getByRole('alertdialog')
    const yeniDugme = (page: Page) => page.getByRole('button', { name: 'Yeni Sürücü' })
    const duzenleDugme = (page: Page) => page.getByRole('button', { name: 'Mehmet Yılmaz adlı sürücüyü düzenle' })
    const odakKartta = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))
    const hazirla = async (page: Page) => {
      await kayitOl(page)
      await suruculereGit(page)
      await surucuEkle(page, 'Mehmet Yılmaz')
    }
    const uyariBekle = async (page: Page) => {
      await expect(uyari(page)).toContainText('Kaydedilmemiş değişiklikler var')
      await expect(kart(page)).toBeVisible()
      await expect(uyari(page).getByRole('button', { name: 'Düzenlemeye dön' })).toBeFocused()
    }

    test('odak kartın içinde kalır; değişiklik yokken uyarısız kapanır ve odak açan düğmeye döner', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).click()
      await expect(kart(page).getByLabel('Ad soyad')).toBeFocused()
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press('Tab')
        expect(await odakKartta(page), `${i + 1}. sekme`).toBe(true)
      }
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press('Shift+Tab')
        expect(await odakKartta(page), `${i + 1}. geri sekme`).toBe(true)
      }
      await page.keyboard.press('Escape')
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
      await expect(yeniDugme(page)).toBeFocused()

      await duzenleDugme(page).click()
      await expect(kart(page).getByLabel('Ad soyad')).toBeFocused()
      await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(duzenleDugme(page)).toBeFocused()
    })

    test('kaydedilmemiş değişiklikle kapatma sorar: Escape, Vazgeç, Kapat, arka plan ve geri tuşu', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).click()
      await kart(page).getByLabel('Ad soyad').fill('Ali Kaya')
      const yollar: [string, () => Promise<void>][] = [
        ['Escape', () => page.keyboard.press('Escape')],
        ['Vazgeç', () => kart(page).getByRole('button', { name: 'Vazgeç' }).click()],
        ['Kapat', () => kart(page).getByRole('button', { name: 'Kapat' }).click()],
        ['geri tuşu', async () => { await page.goBack() }],
      ]
      if (masaustu) yollar.push(['arka plan', () => page.locator('.perde').click({ position: { x: 20, y: 20 } })])
      for (const [ad, kapat] of yollar) {
        await kapat()
        await uyariBekle(page)
        await uyari(page).getByRole('button', { name: 'Düzenlemeye dön' }).click()
        await expect(uyari(page), ad).toHaveCount(0)
        await expect(kart(page).getByLabel('Ad soyad'), ad).toHaveValue('Ali Kaya')
        expect(await odakKartta(page), ad).toBe(true)
        await expect(page).toHaveURL(/\/suruculer$/)
      }
      await page.keyboard.press('Escape')
      await uyari(page).getByRole('button', { name: 'Değişiklikleri sil ve kapat' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(yeniDugme(page)).toBeFocused()
      await expect(satirlar(page)).toHaveCount(1)

      await duzenleDugme(page).click()
      await kart(page).getByLabel('Telefon').fill('0532 555 01 44')
      await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
      await uyariBekle(page)
      await uyari(page).getByRole('button', { name: 'Düzenlemeye dön' }).click()
      await kart(page).getByRole('button', { name: 'Kaydet' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(satir(page, /Mehmet Yılmaz/)).toContainText('0532 555 01 44')
      await expect(duzenleDugme(page)).toBeFocused()
    })
  })
}
