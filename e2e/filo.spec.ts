import { test, expect, type Page } from '@playwright/test'
import { denemeyiBitir, dikeyKaydir, kartSigar, TELEFON, yanaTasmaz, yataydaIcinde } from './telefon'
import { cikisYap, davetleKatil, girisYap, kayitOl } from './yardimci'

const banu = { adSoyad: 'Banu Batum', firmaAdi: 'Batum Lojistik', eposta: 'banu@batum.test', sifre: 'gizli-sifre' }

const filoyaGit = async (page: Page) => {
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: 'Filo' }).click()
  await expect(page.getByRole('heading', { name: 'Filo', level: 1 })).toBeAttached()
}
const kart = (page: Page) => page.getByRole('dialog')
const satir = (page: Page, ad: string | RegExp) => page.getByRole('row', { name: ad })
const satirlar = (page: Page) => page.locator('tbody tr')
const kpi = (page: Page, id: string) => page.getByTestId(id).locator('.v')

async function aracEkle(page: Page, plaka: string, ek: Record<string, string> = {}, tur?: string) {
  await page.getByRole('button', { name: 'Yeni Araç' }).click()
  if (tur) await kart(page).getByRole('button', { name: tur, exact: true }).click()
  await kart(page).getByLabel('Plaka').fill(plaka)
  for (const [etiket, deger] of Object.entries(ek)) await kart(page).getByLabel(etiket, { exact: true }).fill(deger)
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toHaveCount(0)
}

test('yeni araç eklenir, plakası düzeltilir, listede görünür ve sayfa yenilenince durur', async ({ page }) => {
  await kayitOl(page)
  await filoyaGit(page)
  await expect(page.getByText('Henüz araç eklenmedi')).toBeVisible()
  await expect(kpi(page, 'toplam-arac')).toHaveText('0')

  await page.getByRole('button', { name: 'İlk aracı ekle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Yeni araç' })).toBeVisible()
  await expect(kart(page).getByText('Yalnızca plaka zorunludur.')).toBeVisible()
  await expect(kart(page).getByLabel('Dorse tipi')).toHaveCount(0)
  await kart(page).getByLabel('Plaka').fill('34abc123')
  await kart(page).getByLabel('Marka').fill('  Volvo ')
  await kart(page).getByLabel('Model', { exact: true }).fill('FH 460')
  await kart(page).getByLabel('Model yılı').fill('2021')
  await kart(page).getByLabel('Not').fill('Yeni lastik takıldı.')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toHaveCount(0)

  const yeni = satir(page, /34 ABC 123/)
  await expect(yeni).toContainText('Çekici')
  await expect(yeni).toContainText('Volvo FH 460')
  await expect(yeni).toContainText('2021')
  await expect(yeni).toContainText('Müsait')
  await expect(kpi(page, 'toplam-arac')).toHaveText('1')
  await expect(kpi(page, 'musait-arac')).toHaveText('1')

  await aracEkle(page, '34 drs 456', { 'Dorse tipi': 'Tenteli', Marka: 'Krone' }, 'Dorse')
  await expect(satir(page, /34 DRS 456/)).toContainText('Tenteli')
  await expect(page.getByTestId('toplam-arac')).toContainText('1 çekici · 1 dorse')

  await page.reload()
  await expect(satirlar(page)).toHaveCount(2)
  await page.getByRole('button', { name: '34 ABC 123 plakalı aracı görüntüle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Araç bilgileri' })).toBeVisible()
  await expect(kart(page).getByLabel('Plaka')).toHaveValue('34 ABC 123')
  await expect(kart(page).getByLabel('Plaka')).not.toBeEditable()
  await expect(kart(page).getByLabel('Marka')).toHaveValue('Volvo')
  await expect(kart(page).getByLabel('Not')).toHaveValue('Yeni lastik takıldı.')
  await expect(kart(page).getByRole('button', { name: 'Kaydet' })).toHaveCount(0)
})

test('eksik ve hatalı alanlar kaydedilmez; aynı plaka ikinci kez eklenemez', async ({ page }) => {
  await kayitOl(page)
  await filoyaGit(page)
  await aracEkle(page, '34 ABC 123')

  await page.getByRole('button', { name: 'Yeni Araç' }).click()
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page).getByText('Plaka en az 2 karakter olmalı.')).toBeVisible()
  await expect(kart(page).getByLabel('Plaka')).toHaveAttribute('aria-invalid', 'true')
  await kart(page).getByLabel('Plaka').fill('06 ANK 61')
  for (const yil of ['1900', 'yeni', '2020,5']) {
    await kart(page).getByLabel('Model yılı').fill(yil)
    await kart(page).getByRole('button', { name: 'Kaydet' }).click()
    await expect(kart(page).getByText('Model yılı 1950 ile 2100 arasında olmalı.')).toBeVisible()
  }
  await kart(page).getByLabel('Model yılı').fill('')
  // Yazım farkı plakayı farklı yapmaz.
  await kart(page).getByLabel('Plaka').fill('34-abc-123')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page).getByRole('alert')).toContainText('Bu plaka zaten kayıtlı')
  await expect(kart(page)).toBeVisible()
  await kart(page).getByLabel('Plaka').fill('06 ANK 61')
  await expect(kart(page).getByRole('alert')).toHaveCount(0)
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(satirlar(page)).toHaveCount(2)
})

test('araç düzenlenir, bakıma alınır, silinir ve silinenlerden geri alınır', async ({ page }) => {
  await kayitOl(page)
  await filoyaGit(page)
  await aracEkle(page, '34 ABC 123', { Marka: 'Volvo' })
  await aracEkle(page, '06 ANK 61')

  await page.getByRole('button', { name: '34 ABC 123 plakalı aracı düzenle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Aracı düzenle' })).toBeVisible()
  await expect(kart(page).getByRole('button', { name: 'Seferde' })).toHaveCount(0)
  await kart(page).getByRole('button', { name: 'Bakımda' }).click()
  await kart(page).getByLabel('Marka').fill('Scania')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(satir(page, /34 ABC 123/)).toContainText('Scania')
  await expect(satir(page, /34 ABC 123/)).toContainText('Bakımda')
  await expect(kpi(page, 'bakimda-arac')).toHaveText('1')
  await expect(kpi(page, 'musait-arac')).toHaveText('1')

  // Silme onay ister; vazgeçilirse silinmez.
  await page.getByRole('button', { name: '34 ABC 123 plakalı aracı sil' }).click()
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(satirlar(page)).toHaveCount(2)
  await page.getByRole('button', { name: '34 ABC 123 plakalı aracı sil' }).click()
  await page.getByRole('button', { name: 'Evet, sil' }).click()
  await expect(satirlar(page)).toHaveCount(1)
  await expect(kpi(page, 'toplam-arac')).toHaveText('1')

  // Silinen aracın plakası yeniden kullanılabilir; plaka doluyken eskisi geri alınamaz.
  await aracEkle(page, '34 ABC 123', { Marka: 'DAF' })
  await page.getByRole('button', { name: /Silinenler · 1/ }).click()
  await expect(satirlar(page)).toHaveCount(1)
  await expect(page.getByRole('button', { name: /plakalı aracı düzenle/ })).toHaveCount(0)
  await page.getByRole('button', { name: '34 ABC 123 plakalı aracı geri al' }).click()
  await expect(page.getByRole('alert')).toContainText('Bu plaka zaten kayıtlı')
  await expect(satirlar(page)).toHaveCount(1)
  await page.getByRole('button', { name: /Silinenler/ }).click()
  await page.getByRole('button', { name: '34 ABC 123 plakalı aracı sil' }).click()
  await page.getByRole('button', { name: 'Evet, sil' }).click()
  await page.getByRole('button', { name: /Silinenler · 2/ }).click()
  await page.getByRole('row', { name: /34 ABC 123/ }).filter({ hasText: 'Scania' }).getByRole('button', { name: /geri al/ }).click()
  await expect(satirlar(page)).toHaveCount(1)
  await page.getByRole('button', { name: /Silinenler · 1/ }).click()
  await expect(satir(page, /34 ABC 123/)).toContainText('Scania')
  await page.reload()
  await expect(satirlar(page)).toHaveCount(2)
})

test('firma ayrımı: bir firma diğerinin araçlarını görmez; aynı plaka iki firmada olabilir', async ({ page }) => {
  await kayitOl(page)
  await filoyaGit(page)
  await aracEkle(page, '34 ABC 123', { Marka: 'Volvo' })
  await cikisYap(page)

  await kayitOl(page, banu)
  await filoyaGit(page)
  await expect(page.getByText('Henüz araç eklenmedi')).toBeVisible()
  await expect(page.getByText('34 ABC 123')).toHaveCount(0)
  await aracEkle(page, '34 ABC 123', { Marka: 'MAN' })
  await aracEkle(page, '61 BTM 61')
  await expect(satirlar(page)).toHaveCount(2)
  await cikisYap(page)

  await girisYap(page)
  await filoyaGit(page)
  await expect(satirlar(page)).toHaveCount(1)
  await expect(satir(page, /34 ABC 123/)).toContainText('Volvo')
  await expect(page.getByText('61 BTM 61')).toHaveCount(0)
})

test('görüntüleyici araçları görür ama ekleyemez, değiştiremez, silemez', async ({ page }) => {
  await kayitOl(page)
  await filoyaGit(page)
  await aracEkle(page, '34 ABC 123', { Marka: 'Volvo' })
  await davetleKatil(page, 'Görüntüleyici', { adSoyad: 'Gül Aras', eposta: 'gul@aras.test' })
  await filoyaGit(page)

  await expect(satir(page, /34 ABC 123/)).toContainText('Volvo')
  await expect(page.getByRole('button', { name: 'Yeni Araç' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /plakalı aracı düzenle/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /plakalı aracı sil/ })).toHaveCount(0)
  await page.getByRole('button', { name: '34 ABC 123 plakalı aracı görüntüle' }).click()
  await expect(kart(page).getByLabel('Plaka')).not.toBeEditable()
  await expect(kart(page).getByRole('button', { name: 'Kaydet' })).toHaveCount(0)
  await expect(kart(page).getByRole('button', { name: 'Düzenle' })).toHaveCount(0)
  await kart(page).getByRole('button', { name: 'Kapat' }).last().click()
  await page.getByRole('button', { name: /Silinenler/ }).click()
  await expect(page.getByText('Silinmiş araç yok')).toBeVisible()
})

test('operasyon kullanıcısı araç ekler, düzenler ve siler', async ({ page }) => {
  await kayitOl(page)
  await davetleKatil(page, 'Operasyon', { adSoyad: 'Ayşe Aras', eposta: 'ayse@aras.test' })
  await filoyaGit(page)
  await aracEkle(page, '35 IZM 35')
  await page.getByRole('button', { name: '35 IZM 35 plakalı aracı düzenle' }).click()
  await kart(page).getByLabel('Marka').fill('Ford Trucks')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(satir(page, /35 IZM 35/)).toContainText('Ford Trucks')
  await page.getByRole('button', { name: '35 IZM 35 plakalı aracı sil' }).click()
  await page.getByRole('button', { name: 'Evet, sil' }).click()
  await expect(page.getByText('Henüz araç eklenmedi')).toBeVisible()
})

test('deneme süresi biten firma araçlarını görür ama değiştiremez', async ({ page }) => {
  await kayitOl(page)
  await filoyaGit(page)
  await aracEkle(page, '34 ABC 123')
  await denemeyiBitir(page)
  await expect(satir(page, /34 ABC 123/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Yeni Araç' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /plakalı aracı düzenle/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /plakalı aracı sil/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '34 ABC 123 plakalı aracı görüntüle' })).toBeVisible()
})

test('örnek veri: durumlar seferlerden gelir; arama, tür ve durum süzgeci listeyi daraltır', async ({ page }) => {
  await page.goto('/demo/filo')
  await expect(kpi(page, 'toplam-arac')).toHaveText('24')
  await expect(page.getByTestId('toplam-arac')).toContainText('12 çekici · 12 dorse')
  await expect(kpi(page, 'musait-arac')).toHaveText('14')
  await expect(kpi(page, 'seferde-arac')).toHaveText('6')
  await expect(page.getByTestId('seferde-arac')).toContainText('3 açık seferde')
  await expect(kpi(page, 'bakimda-arac')).toHaveText('4')
  await expect(satirlar(page)).toHaveCount(10)
  await expect(page.getByText('24 araçtan 1–10 arası gösteriliyor')).toBeVisible()

  const ilk = satir(page, /34 ABC 123/)
  await expect(ilk).toContainText('Seferde')
  await expect(ilk).toContainText('S-2412')
  await expect(ilk).toContainText('İstanbul → Münih')
  await expect(ilk).toContainText('Mercedes-Benz Actros 1848')

  await page.getByRole('group', { name: 'Durum' }).getByRole('button', { name: 'Seferde' }).click()
  await expect(satirlar(page)).toHaveCount(6)
  await page.getByRole('group', { name: 'Tür' }).getByRole('button', { name: /Dorse/ }).click()
  await expect(satirlar(page)).toHaveCount(3)
  await expect(satir(page, /34 DRS 456/)).toContainText('S-2412')
  await page.getByRole('group', { name: 'Durum' }).getByRole('button', { name: 'Bakımda' }).click()
  await expect(satirlar(page)).toHaveCount(2)
  await page.getByRole('group', { name: 'Durum' }).getByRole('button', { name: 'Her durum' }).click()
  await page.getByRole('group', { name: 'Tür' }).getByRole('button', { name: /Tümü/ }).click()

  await page.getByLabel('Plaka, marka, model ara…').fill('34abc')
  await expect(satirlar(page)).toHaveCount(1)
  await page.getByLabel('Plaka, marka, model ara…').fill('scania')
  await expect(satirlar(page)).toHaveCount(2)
  await expect(page.getByRole('group', { name: 'Tür' }).getByRole('button', { name: /Tümü/ })).toHaveText('Tümü · 2')
  await page.getByLabel('Plaka, marka, model ara…').fill('olmayan plaka')
  await expect(page.getByText('Aramanıza uyan araç yok')).toBeVisible()
  await page.getByLabel('Plaka, marka, model ara…').fill('')

  // Sayfalar arası geçiş.
  await page.getByRole('button', { name: 'Sonraki sayfa' }).click()
  await expect(page.getByText('24 araçtan 11–20 arası gösteriliyor')).toBeVisible()

  // Örnek veride eklenen araç sayfa yenilenince kaybolur.
  await aracEkle(page, '99 DNM 99')
  await expect(kpi(page, 'toplam-arac')).toHaveText('25')
  await page.reload()
  await expect(kpi(page, 'toplam-arac')).toHaveText('24')
})

test.describe('390 piksel telefon', () => {
  test.use({ viewport: TELEFON })

  test('liste yana taşmaz; sil düğmesi yalnızca dikey kaydırmayla tümüyle görünür ve çalışır', async ({ page }) => {
    await kayitOl(page)
    await filoyaGit(page)
    await aracEkle(page, 'WOB AB 1234 CDE', { Marka: 'Mercedes-Benz', Model: 'Actros 1848 LS Uzun Yol Paketi' })
    await aracEkle(page, '34 DRS 456', { 'Dorse tipi': 'Frigorifik', Marka: 'Schmitz Cargobull' }, 'Dorse')
    for (const p of ['34 ABC 123', '06 ANK 61', '35 IZM 35', '16 EGE 08']) await aracEkle(page, p)
    await expect(satirlar(page)).toHaveCount(6)
    await yanaTasmaz(page, ['.tablo', '.fbar', '.k4'])
    for (const dugme of await page.locator('tbody .isl button').all()) await yataydaIcinde(dugme, (await dugme.getAttribute('aria-label')) ?? 'düğme')
    for (const rozet of await page.locator('tbody .dr').all()) await yataydaIcinde(rozet, 'durum rozeti')
    await yataydaIcinde(page.getByRole('button', { name: 'Yeni Araç' }), 'Yeni Araç')
    // Telefonda tür, plakanın altında yazar.
    await expect(satir(page, /34 DRS 456/).locator('small.dar-goster')).toHaveText('Dorse')
    await expect(satir(page, /34 DRS 456/).locator('small.dar-goster')).toBeVisible()

    const sil = page.getByRole('button', { name: '34 DRS 456 plakalı aracı sil' })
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
    await yataydaIcinde(page.getByRole('button', { name: '34 DRS 456 plakalı aracı geri al' }), 'geri al')
    await yanaTasmaz(page, ['.tablo'])
  })

  test('telefonda araç eklenir ve kalıcıdır; kart ekranı kaplar, yana taşmaz', async ({ page }) => {
    await kayitOl(page)
    await filoyaGit(page)
    await page.getByRole('button', { name: 'İlk aracı ekle' }).click()
    await kart(page).getByRole('button', { name: 'Dorse', exact: true }).click()
    await kartSigar(page)
    await kart(page).getByLabel('Plaka').fill('34drs456')
    await kart(page).getByLabel('Dorse tipi').fill('Tenteli')
    await kart(page).getByLabel('Not').fill('Telefonda eklendi.')
    await kart(page).getByRole('button', { name: 'Kaydet' }).click()
    await expect(kart(page)).toHaveCount(0)
    await page.reload()
    await expect(satir(page, /34 DRS 456/)).toContainText('Müsait')
    await page.getByRole('button', { name: '34 DRS 456 plakalı aracı görüntüle' }).click()
    await kartSigar(page)
    await expect(kart(page).getByLabel('Not')).toHaveValue('Telefonda eklendi.')
  })

  test('örnek veri listesi telefonda yana taşmaz', async ({ page }) => {
    await page.goto('/demo/filo')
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
    const yeniDugme = (page: Page) => page.getByRole('button', { name: 'Yeni Araç' })
    const duzenleDugme = (page: Page) => page.getByRole('button', { name: '34 ABC 123 plakalı aracı düzenle' })
    const odakKartta = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))
    const hazirla = async (page: Page) => {
      await kayitOl(page)
      await filoyaGit(page)
      await aracEkle(page, '34 ABC 123', { Marka: 'Volvo' })
    }
    const uyariBekle = async (page: Page) => {
      await expect(uyari(page)).toContainText('Kaydedilmemiş değişiklikler var')
      await expect(kart(page)).toBeVisible()
      await expect(uyari(page).getByRole('button', { name: 'Düzenlemeye dön' })).toBeFocused()
    }

    test('odak kartın içinde kalır; değişiklik yokken uyarısız kapanır ve odak açan düğmeye döner', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).click()
      await expect(kart(page).getByLabel('Plaka')).toBeFocused()
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab')
        expect(await odakKartta(page), `${i + 1}. sekme`).toBe(true)
      }
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Shift+Tab')
        expect(await odakKartta(page), `${i + 1}. geri sekme`).toBe(true)
      }
      await page.keyboard.press('Escape')
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
      await expect(yeniDugme(page)).toBeFocused()

      await duzenleDugme(page).click()
      await expect(kart(page).getByLabel('Plaka')).toBeFocused()
      await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(duzenleDugme(page)).toBeFocused()

      const goz = page.getByRole('button', { name: '34 ABC 123 plakalı aracı görüntüle' })
      await goz.click()
      expect(await odakKartta(page)).toBe(true)
      await kart(page).getByRole('button', { name: 'Düzenle', exact: true }).click()
      await expect(kart(page).getByRole('heading', { name: 'Aracı düzenle' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(kart(page)).toHaveCount(0)
      await expect(goz).toBeFocused()
    })

    test('kaydedilmemiş değişiklikle kapatma sorar: Escape, Vazgeç, Kapat, arka plan ve geri tuşu', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).click()
      await kart(page).getByLabel('Plaka').fill('06 ANK 61')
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
        // Uyarıda sekme yalnızca iki düğme arasında döner; Escape düzenlemeye döndürür.
        await page.keyboard.press('Tab')
        await expect(uyari(page).getByRole('button', { name: 'Değişiklikleri sil ve kapat' })).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(uyari(page).getByRole('button', { name: 'Düzenlemeye dön' })).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(uyari(page), ad).toHaveCount(0)
        await expect(kart(page).getByLabel('Plaka'), ad).toHaveValue('06 ANK 61')
        expect(await odakKartta(page), ad).toBe(true)
        await expect(page).toHaveURL(/\/filo$/)
      }
      // Sayfadan ayrılırken tarayıcı da sorar.
      expect(await page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented })).toBe(true)

      await page.keyboard.press('Escape')
      await uyari(page).getByRole('button', { name: 'Değişiklikleri sil ve kapat' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(yeniDugme(page)).toBeFocused()
      await expect(satirlar(page)).toHaveCount(1)
      expect(await page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented })).toBe(false)

      // Eski kayıtta: değişiklik sonrası sorar; kaydedince sormadan kapanır.
      await duzenleDugme(page).click()
      await kart(page).getByRole('button', { name: 'Bakımda' }).click()
      await page.keyboard.press('Escape')
      await uyariBekle(page)
      await uyari(page).getByRole('button', { name: 'Düzenlemeye dön' }).click()
      await kart(page).getByRole('button', { name: 'Kaydet' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
      await expect(satir(page, /34 ABC 123/)).toContainText('Bakımda')
      await expect(duzenleDugme(page)).toBeFocused()
    })
  })
}
