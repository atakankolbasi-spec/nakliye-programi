import { test, expect, type Page } from '@playwright/test'
import { cikisYap, davetleKatil, girisYap, kayitOl } from './yardimci'

const banu = { adSoyad: 'Banu Batum', firmaAdi: 'Batum Lojistik', eposta: 'banu@batum.test', sifre: 'gizli-sifre' }

const carilereGit = async (page: Page) => {
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: 'Cariler' }).click()
  await expect(page.getByRole('heading', { name: 'Cariler', level: 1 })).toBeAttached()
}
const kart = (page: Page) => page.getByRole('dialog')
const satir = (page: Page, ad: string | RegExp) => page.getByRole('row', { name: ad })
const satirlar = (page: Page) => page.locator('tbody tr')

async function cariEkle(page: Page, unvan: string, ek: Record<string, string> = {}, tur?: string) {
  await page.getByRole('button', { name: 'Yeni Cari' }).click()
  if (tur) await kart(page).getByRole('button', { name: tur, exact: true }).click()
  await kart(page).getByLabel('Ünvan').fill(unvan)
  for (const [etiket, deger] of Object.entries(ek)) await kart(page).getByLabel(etiket, { exact: true }).fill(deger)
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toHaveCount(0)
}

test('yeni cari eklenir, listede görünür ve sayfa yenilenince durur', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  await expect(page.getByText('Henüz cari eklenmedi')).toBeVisible()

  await page.getByRole('button', { name: 'Yeni Cari' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Yeni cari' })).toBeVisible()
  await kart(page).getByLabel('Ünvan').fill('  Marmara Ambalaj San. ve Tic. A.Ş. ')
  await kart(page).getByLabel('Kısa ad').fill('Marmara Ambalaj')
  await kart(page).getByLabel('Vade (gün)').fill('45')
  await kart(page).getByLabel('Vergi dairesi').fill('Gebze')
  await kart(page).getByLabel('Vergi / TC no').fill('6120458731')
  await kart(page).getByLabel('Yetkili').fill('Selin Marmara')
  await kart(page).getByLabel('Telefon').fill('0262 555 01 23')
  await kart(page).getByLabel('E-posta').fill('lojistik@marmaraambalaj.example')
  await kart(page).getByLabel('Şehir', { exact: true }).fill('Kocaeli')
  await kart(page).getByRole('button', { name: 'Adres ekle' }).click()
  await kart(page).getByLabel('1. adresin adı').fill('Fabrika')
  await kart(page).getByLabel('1. adresin şehri').fill('Kocaeli')
  await kart(page).getByLabel('1. adresin açık adresi').fill('GOSB 1600. Sok. No:12, Gebze')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page)).toHaveCount(0)

  const s = satir(page, /Marmara Ambalaj/)
  await expect(s).toContainText('Marmara Ambalaj San. ve Tic. A.Ş.')
  await expect(s).toContainText('Gebze VD 6120458731')
  await expect(s).toContainText('Müşteri')
  await expect(s).toContainText('Selin Marmara')
  await expect(s).toContainText('Kocaeli')
  await expect(s).toContainText('45 gün')
  await expect(s.getByText('Müşteri')).toHaveCount(2)
  await expect(s.getByText('Müşteri').and(page.locator(':visible'))).toHaveCount(1)
  await expect(page.getByTestId('toplam-cari')).toContainText('1')

  await page.reload()
  await expect(satir(page, /Marmara Ambalaj/)).toBeVisible()
  await page.getByRole('button', { name: 'Marmara Ambalaj carisini düzenle' }).click()
  await expect(kart(page).getByLabel('Ünvan')).toHaveValue('Marmara Ambalaj San. ve Tic. A.Ş.')
  await expect(kart(page).getByLabel('1. adresin açık adresi')).toHaveValue('GOSB 1600. Sok. No:12, Gebze')
})

test('eksik ve hatalı alanlar kaydedilmez, hatası alanın altında yazar', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  await page.getByRole('button', { name: 'Yeni Cari' }).click()
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page).getByText('Ünvan en az 2 karakter olmalı.')).toBeVisible()
  await expect(kart(page).getByLabel('Ünvan')).toHaveAttribute('aria-invalid', 'true')
  await kart(page).getByLabel('Ünvan').fill('Aras Tekstil')
  await kart(page).getByLabel('Vade (gün)').fill('400')
  await kart(page).getByLabel('E-posta').fill('lojistik@')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(kart(page).getByText('Vade 0 ile 365 gün arasında olmalı.')).toBeVisible()
  await expect(kart(page).getByText('Geçerli bir e-posta adresi yazın.')).toBeVisible()
  await expect(kart(page).getByText('Ünvan en az 2 karakter olmalı.')).toHaveCount(0)
  await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('Kaydedilmemiş değişiklikler var')
  await page.getByRole('button', { name: 'Değişiklikleri sil ve kapat' }).click()
  await expect(kart(page)).toHaveCount(0)
  await expect(page.getByText('Henüz cari eklenmedi')).toBeVisible()
})

test('cari düzenlenir, silinir ve silinenlerden geri alınır', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  await cariEkle(page, 'Aras Tekstil', { 'Vade (gün)': '30' })
  await cariEkle(page, 'Nova Kimya')

  await page.getByRole('button', { name: 'Aras Tekstil carisini düzenle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Cariyi düzenle' })).toBeVisible()
  await kart(page).getByLabel('Vade (gün)').fill('60')
  await kart(page).getByRole('button', { name: 'Tedarikçi', exact: true }).click()
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(satir(page, /Aras Tekstil/)).toContainText('60 gün')
  await expect(satir(page, /Aras Tekstil/)).toContainText('Tedarikçi')

  await page.getByRole('button', { name: 'Nova Kimya carisini sil' }).click()
  await expect(satir(page, /Nova Kimya/)).toBeVisible()
  await page.getByRole('button', { name: 'Evet, sil' }).click()
  await expect(satir(page, /Nova Kimya/)).toHaveCount(0)
  await expect(satirlar(page)).toHaveCount(1)

  await page.getByRole('button', { name: /Silinenler/ }).click()
  await expect(satirlar(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Nova Kimya carisini geri al' }).click()
  await expect(page.getByText('Silinmiş cari yok')).toBeVisible()
  await page.getByRole('button', { name: /Silinenler/ }).click()
  await expect(satirlar(page)).toHaveCount(2)
})

test('arama ve tür süzgeci listeyi daraltır', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  await cariEkle(page, 'Işık Çelik San.', { Şehir: 'İzmir', 'Vergi / TC no': '0710012345' })
  await cariEkle(page, 'Öz-Yol Nakliyat', { Şehir: 'Bursa' }, 'Tedarikçi')
  await cariEkle(page, 'Kuzey Lojistik', {}, 'İkisi de')
  const ara = page.getByRole('searchbox', { name: 'Cari adı, vergi no, şehir ara…' })

  await ara.fill('ISIK')
  await expect(satirlar(page)).toHaveCount(1)
  await expect(satir(page, /Işık Çelik/)).toBeVisible()
  await ara.fill('07100')
  await expect(satirlar(page)).toHaveCount(1)
  await ara.fill('bursa')
  await expect(satir(page, /Öz-Yol/)).toBeVisible()
  await ara.fill('yok böyle cari')
  await expect(page.getByText('Aramanıza uyan cari yok')).toBeVisible()
  await ara.fill('')

  const tur = page.getByRole('group', { name: 'Tür' })
  await expect(tur.getByRole('button', { name: 'Tümü · 3' })).toHaveAttribute('aria-pressed', 'true')
  await tur.getByRole('button', { name: 'Tedarikçi · 1' }).click()
  await expect(satirlar(page)).toHaveCount(1)
  await expect(satir(page, /Öz-Yol/)).toBeVisible()
  await tur.getByRole('button', { name: 'Müşteri · 1' }).click()
  await expect(satir(page, /Işık Çelik/)).toBeVisible()
  await tur.getByRole('button', { name: 'İkisi de · 1' }).click()
  await expect(satir(page, /Kuzey Lojistik/)).toBeVisible()
})

test('birden çok cari seçilip birlikte silinir', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  for (const ad of ['Aras Tekstil', 'Nova Kimya', 'Ege Gıda']) await cariEkle(page, ad)
  await page.getByRole('checkbox', { name: 'Aras Tekstil carisini seç' }).check()
  await page.getByRole('checkbox', { name: 'Ege Gıda carisini seç' }).check()
  await expect(page.getByText('2 cari seçildi')).toBeVisible()
  await page.getByRole('button', { name: 'Seçilenleri sil' }).click()
  await page.getByRole('button', { name: 'Evet, sil' }).click()
  await expect(satirlar(page)).toHaveCount(1)
  await expect(satir(page, /Nova Kimya/)).toBeVisible()
  await expect(page.getByText('cari seçildi')).toHaveCount(0)
})

test('firma ayrımı: bir firma diğerinin carilerini görmez', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  await cariEkle(page, 'Aras Müşterisi A.Ş.')
  await cikisYap(page)

  await kayitOl(page, banu)
  await carilereGit(page)
  await expect(page.getByText('Henüz cari eklenmedi')).toBeVisible()
  await expect(page.getByText('Aras Müşterisi')).toHaveCount(0)
  await cariEkle(page, 'Batum Müşterisi Ltd.')
  await expect(satirlar(page)).toHaveCount(1)
  await cikisYap(page)

  await girisYap(page)
  await carilereGit(page)
  await expect(satirlar(page)).toHaveCount(1)
  await expect(satir(page, /Aras Müşterisi/)).toBeVisible()
  await expect(page.getByText('Batum Müşterisi')).toHaveCount(0)
})

test('görüntüleyici carileri görür ama ekleyemez, değiştiremez, silemez', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  await cariEkle(page, 'Aras Tekstil', { Yetkili: 'Kemal Aras' })
  await davetleKatil(page, 'Görüntüleyici', { adSoyad: 'Gül Aras', eposta: 'gul@aras.test' })
  await carilereGit(page)

  await expect(satir(page, /Aras Tekstil/)).toContainText('Kemal Aras')
  await expect(page.getByRole('button', { name: 'Yeni Cari' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /carisini düzenle/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /carisini sil/ })).toHaveCount(0)
  await expect(page.getByRole('checkbox')).toHaveCount(0)

  await page.getByRole('button', { name: 'Aras Tekstil carisini görüntüle' }).click()
  await expect(kart(page).getByRole('heading', { name: 'Cari bilgileri' })).toBeVisible()
  await expect(kart(page).getByLabel('Ünvan')).toHaveValue('Aras Tekstil')
  await expect(kart(page).getByLabel('Ünvan')).not.toBeEditable()
  await expect(kart(page).getByRole('button', { name: 'Kaydet' })).toHaveCount(0)
  await expect(kart(page).getByRole('button', { name: 'Düzenle' })).toHaveCount(0)
})

test('operasyon kullanıcısı cari ekler ve düzenler', async ({ page }) => {
  await kayitOl(page)
  await davetleKatil(page, 'Operasyon', { adSoyad: 'Ayşe Aras', eposta: 'ayse@aras.test' })
  await carilereGit(page)
  await cariEkle(page, 'Nova Kimya')
  await page.getByRole('button', { name: 'Nova Kimya carisini düzenle' }).click()
  await kart(page).getByLabel('Şehir', { exact: true }).fill('İzmir')
  await kart(page).getByRole('button', { name: 'Kaydet' }).click()
  await expect(satir(page, /Nova Kimya/)).toContainText('İzmir')
})

test('deneme süresi biten firma carilerini görür ama değiştiremez', async ({ page }) => {
  await kayitOl(page)
  await carilereGit(page)
  await cariEkle(page, 'Aras Tekstil')
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('nakliye-bellek-v1')!)
    d.firmalar[0].denemeBitis = '2020-01-01'
    localStorage.setItem('nakliye-bellek-v1', JSON.stringify(d))
  })
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Deneme süreniz bitti')
  await expect(satir(page, /Aras Tekstil/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Yeni Cari' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /carisini düzenle/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Aras Tekstil carisini görüntüle' })).toBeVisible()
})

test('örnek veri gezintisinde cariler sefer ve ciro bilgisiyle görünür; eklenen kaydedilmez', async ({ page }) => {
  await page.goto('/demo/cariler?bugun=2026-12-26')
  await expect(satirlar(page)).toHaveCount(9)
  await expect(page.getByTestId('toplam-cari')).toContainText('9')
  await expect(page.getByTestId('toplam-cari')).toContainText('7 müşteri · 2 tedarikçi')
  await expect(satir(page, /Aras Tekstil/)).toContainText('₺')
  await expect(page.getByTestId('yil-ciro')).toContainText('₺')
  await cariEkle(page, 'Deneme Carisi')
  await expect(satirlar(page)).toHaveCount(10)
  await page.reload()
  await expect(satirlar(page)).toHaveCount(9)
})

test.describe('390 piksel telefon', () => {
  test.use({ viewport: { width: 390, height: 800 } })
  const GENISLIK = 390
  /** Sayfa ve verilen kutular yana kaymıyor mu: içerik genişliği görünen genişliği aşmamalı. */
  const yanaTasmaz = async (page: Page, secici: string[]) => {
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
  const yataydaIcinde = async (hedef: ReturnType<Page['locator']>, ad: string) => {
    const k = await hedef.boundingBox()
    expect(k, `${ad} görünmüyor`).not.toBeNull()
    expect(k!.x, `${ad} soldan taşıyor`).toBeGreaterThanOrEqual(0)
    expect(k!.x + k!.width, `${ad} sağdan taşıyor`).toBeLessThanOrEqual(GENISLIK)
  }
  const uzun = 'Marmara Ambalaj Sanayi ve Dış Ticaret Anonim Şirketi'
  const bitisik = 'Uluslararasınakliyatlojistikhizmetleritaşımacılık'

  test('liste yana taşmaz; sil düğmesi yalnızca dikey kaydırmayla tümüyle görünür ve çalışır', async ({ page }) => {
    await kayitOl(page)
    await carilereGit(page)
    await cariEkle(page, uzun, { 'Vergi dairesi': 'Gebze', 'Vergi / TC no': '6120458731', Yetkili: 'Selin Marmara', Şehir: 'Kocaeli' })
    await cariEkle(page, bitisik, {}, 'Tedarikçi')
    for (const ad of ['Aras Tekstil', 'Nova Kimya', 'Ege Gıda', 'Batum Trade']) await cariEkle(page, ad)
    await expect(satirlar(page)).toHaveCount(6)
    await yanaTasmaz(page, ['.tablo', '.fbar', '.k4'])

    // Her satırın üç düğmesi de yatayda ekranın içinde.
    for (const dugme of await page.locator('tbody .isl button').all()) await yataydaIcinde(dugme, (await dugme.getAttribute('aria-label')) ?? 'düğme')
    await yataydaIcinde(page.getByRole('button', { name: 'Yeni Cari' }), 'Yeni Cari')

    // Yalnızca dikey kaydırma: fare tekeriyle aşağı in, yatay konum hiç değişmesin.
    const sil = page.getByRole('button', { name: `${bitisik} carisini sil` })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(sil).not.toBeInViewport({ ratio: 1 })
    for (let i = 0; i < 20 && !(await sil.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight })); i++) {
      await page.mouse.wheel(0, 150)
    }
    expect(await page.evaluate(() => window.scrollX)).toBe(0)
    await expect(sil).toBeInViewport({ ratio: 1 })
    await yataydaIcinde(sil, 'sil düğmesi')

    // Kullanılabilir: dokun, onayla, cari listeden kalksın. Onay düğmeleri de taşmamalı.
    await sil.click({ trial: true })
    await sil.click()
    await yataydaIcinde(page.getByRole('button', { name: 'Evet, sil' }), 'Evet, sil')
    await yataydaIcinde(page.getByRole('button', { name: 'Vazgeç' }), 'Vazgeç')
    await yanaTasmaz(page, ['.tablo'])
    await page.getByRole('button', { name: 'Evet, sil' }).click()
    await expect(satirlar(page)).toHaveCount(5)
    await expect(page.getByText(bitisik)).toHaveCount(0)
    await expect(satir(page, /Marmara Ambalaj/)).toContainText('Müşteri')

    // Seçim çubuğu ve silinenler görünümü de taşmaz.
    await page.getByRole('checkbox', { name: 'Aras Tekstil carisini seç' }).check()
    await yataydaIcinde(page.getByRole('button', { name: 'Seçilenleri sil' }), 'Seçilenleri sil')
    await yanaTasmaz(page, ['.tablo', '.secili'])
    await page.getByRole('button', { name: /Silinenler/ }).click()
    await yataydaIcinde(page.getByRole('button', { name: `${bitisik} carisini geri al` }), 'geri al')
    await yanaTasmaz(page, ['.tablo'])
  })

  test('telefonda cari eklenir, listede görünür, kalıcıdır; kart ekranı kaplar ve Kaydet hemen görünür', async ({ page }) => {
    await kayitOl(page)
    await carilereGit(page)
    await cariEkle(page, 'Marmara Ambalaj San. ve Tic. A.Ş.', { Yetkili: 'Selin Marmara', Şehir: 'Kocaeli' })
    await expect(satir(page, /Marmara Ambalaj/)).toBeVisible()
    await expect(satir(page, /Marmara Ambalaj/)).toContainText('Müşteri')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.reload()
    await expect(satir(page, /Marmara Ambalaj/)).toBeVisible()

    // Kart açılır açılmaz, hiçbir şey yazmadan ve kaydırmadan.
    await page.getByRole('button', { name: 'Yeni Cari' }).click()
    const kutu = await kart(page).boundingBox()
    expect(kutu?.width).toBe(GENISLIK)
    await expect(kart(page).getByRole('button', { name: 'Kaydet' })).toBeInViewport({ ratio: 1 })
    await kart(page).getByRole('button', { name: 'Vazgeç' }).click()

    // Telefonda düzenleme de kaydedilir.
    await page.getByRole('button', { name: 'Marmara Ambalaj San. ve Tic. A.Ş. carisini düzenle' }).click()
    await expect(kart(page).getByLabel('Yetkili')).toHaveValue('Selin Marmara')
    await expect(kart(page).getByLabel('Şehir', { exact: true })).toHaveValue('Kocaeli')
    await kart(page).getByLabel('Kısa ad').fill('Marmara')
    await kart(page).getByRole('button', { name: 'Kaydet' }).click()
    await expect(kart(page)).toHaveCount(0)
    await expect(satir(page, /Marmara/)).toContainText('Marmara Ambalaj San. ve Tic. A.Ş.')
  })

  test('cari kartı ekranı tam kaplar, yana taşmaz; bütün alanlar ve düğmeler ekranın içindedir', async ({ page }) => {
    await kayitOl(page)
    await carilereGit(page)
    await page.getByRole('button', { name: 'Yeni Cari' }).click()
    await kart(page).getByLabel('Ünvan').fill(`${uzun} ${bitisik}`)
    await kart(page).getByRole('button', { name: 'Adres ekle' }).click()
    await kart(page).getByLabel('1. adresin adı').fill('Fabrika')
    await kart(page).getByLabel('1. adresin açık adresi').fill('Gebze Organize Sanayi Bölgesi 1600. Sokak No:12 Kat:3 Daire:7, Gebze / Kocaeli')
    await kart(page).getByLabel('Not').fill('n'.repeat(300))

    const kutu = await kart(page).boundingBox()
    expect(kutu).toMatchObject({ x: 0, width: GENISLIK })
    await yanaTasmaz(page, ['.cekmece', '.cekmece .govde'])
    for (const alan of await kart(page).locator('input, textarea, button').all()) {
      await alan.scrollIntoViewIfNeeded()
      await yataydaIcinde(alan, (await alan.getAttribute('aria-label')) ?? (await alan.textContent()) ?? 'alan')
    }
    expect(await kart(page).locator('.govde').evaluate((e) => e.scrollLeft)).toBe(0)
    for (const ad of ['Vazgeç', 'Kaydet']) await expect(kart(page).getByRole('button', { name: ad })).toBeInViewport({ ratio: 1 })
    await kart(page).getByRole('button', { name: 'Kaydet' }).click()
    await expect(kart(page)).toHaveCount(0)
    await yanaTasmaz(page, ['.tablo'])
    // Kaydedilen kayıt listede; adresi ve notu saklanmış.
    await expect(satirlar(page)).toHaveCount(1)
    await expect(satir(page, /Marmara Ambalaj/)).toBeVisible()
    await page.getByRole('button', { name: /carisini görüntüle/ }).click()
    await expect(kart(page).getByLabel('1. adresin adı')).toHaveValue('Fabrika')
    await expect(kart(page).getByLabel('1. adresin açık adresi')).toHaveValue(/Gebze Organize Sanayi/)
    await expect(kart(page).getByLabel('Not')).toHaveValue('n'.repeat(300))
    await yanaTasmaz(page, ['.cekmece', '.cekmece .govde'])
  })
})

// ── Kart: klavye odağı ve kaydedilmemiş değişiklik uyarısı (masaüstü ve telefon) ──
for (const [ortam, ekran] of [['masaüstü', { width: 1280, height: 800 }], ['390 piksel telefon', { width: 390, height: 800 }]] as const) {
  test.describe(`kart odağı ve vazgeçme uyarısı · ${ortam}`, () => {
    test.use({ viewport: ekran })
    const masaustu = ekran.width > 700
    const uyari = (page: Page) => page.getByRole('alertdialog')
    const yeniDugme = (page: Page) => page.getByRole('button', { name: 'Yeni Cari' })
    const duzenleDugme = (page: Page, ad: string) => page.getByRole('button', { name: `${ad} carisini düzenle` })
    const odakKartta = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))
    const odakUyarida = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[role=alertdialog]'))
    const hazirla = async (page: Page) => {
      await kayitOl(page)
      await carilereGit(page)
      await cariEkle(page, 'Aras Tekstil', { 'Vade (gün)': '30' })
    }
    /** Uyarı açık, kart ve yazılanlar yerinde, odak güvenli düğmede. */
    const uyariBekle = async (page: Page) => {
      await expect(uyari(page)).toBeVisible()
      await expect(uyari(page)).toContainText('Kaydedilmemiş değişiklikler var')
      await expect(kart(page)).toBeVisible()
      await expect(uyari(page).getByRole('button', { name: 'Düzenlemeye dön' })).toBeFocused()
    }
    const don = async (page: Page) => {
      await uyari(page).getByRole('button', { name: 'Düzenlemeye dön' }).click()
      await expect(uyari(page)).toHaveCount(0)
      await expect(kart(page)).toBeVisible()
      expect(await odakKartta(page)).toBe(true)
    }

    test('yeni kayıt: odak kartın içinde döner, değişiklik yokken kapanınca Yeni Cari düğmesine döner', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).click()
      await expect(kart(page).getByLabel('Ünvan')).toBeFocused()
      // Geri sekme ilk öğeden (Kapat) son öğeye (Kaydet), ileri sekme son öğeden ilk öğeye atlar.
      await kart(page).getByRole('button', { name: 'Kapat' }).focus()
      await page.keyboard.press('Shift+Tab')
      await expect(kart(page).getByRole('button', { name: 'Kaydet' })).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(kart(page).getByRole('button', { name: 'Kapat' })).toBeFocused()
      // Tam iki tur: odak hiç arkadaki sayfaya çıkmaz.
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab')
        expect(await odakKartta(page), `${i + 1}. sekme`).toBe(true)
      }
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Shift+Tab')
        expect(await odakKartta(page), `${i + 1}. geri sekme`).toBe(true)
      }
      // Değişiklik yok: Escape uyarısız kapatır.
      await page.keyboard.press('Escape')
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
      await expect(yeniDugme(page)).toBeFocused()
      // Vazgeç ve Kapat da uyarısız kapatır, odak geri döner.
      for (const ad of ['Vazgeç', 'Kapat']) {
        await yeniDugme(page).click()
        await kart(page).getByRole('button', { name: ad }).click()
        await expect(kart(page)).toHaveCount(0)
        await expect(uyari(page)).toHaveCount(0)
        await expect(yeniDugme(page)).toBeFocused()
      }
      if (masaustu) {
        await yeniDugme(page).click()
        await page.locator('.perde').click({ position: { x: 20, y: 20 } })
        await expect(kart(page)).toHaveCount(0)
        await expect(yeniDugme(page)).toBeFocused()
      }
    })

    test('eski kayıt: düzenleme ve görüntüleme kartında odak içeride kalır, kapanınca açan düğmeye döner', async ({ page }) => {
      await hazirla(page)
      await duzenleDugme(page, 'Aras Tekstil').click()
      await expect(kart(page).getByLabel('Ünvan')).toBeFocused()
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab')
        expect(await odakKartta(page), `${i + 1}. sekme`).toBe(true)
      }
      await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(duzenleDugme(page, 'Aras Tekstil')).toBeFocused()

      const goz = page.getByRole('button', { name: 'Aras Tekstil carisini görüntüle' })
      await goz.click()
      await expect(kart(page).getByRole('heading', { name: 'Cari bilgileri' })).toBeVisible()
      expect(await odakKartta(page)).toBe(true)
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Shift+Tab')
        expect(await odakKartta(page), `${i + 1}. geri sekme`).toBe(true)
      }
      await page.keyboard.press('Escape')
      await expect(kart(page)).toHaveCount(0)
      await expect(goz).toBeFocused()

      // Görüntülemeden düzenlemeye geçilip kapatılınca odak yine ilk açan düğmeye döner.
      await goz.click()
      await kart(page).getByRole('button', { name: 'Düzenle', exact: true }).click()
      await expect(kart(page).getByRole('heading', { name: 'Cariyi düzenle' })).toBeVisible()
      await expect(kart(page).getByLabel('Ünvan')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(kart(page)).toHaveCount(0)
      await expect(goz).toBeFocused()
    })

    test('kaydet: uyarı çıkmaz, odak açan düğmeye döner (yeni ve eski kayıt)', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).click()
      await kart(page).getByLabel('Ünvan').fill('Nova Kimya')
      await kart(page).getByRole('button', { name: 'Kaydet' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
      await expect(satir(page, /Nova Kimya/)).toBeVisible()
      await expect(yeniDugme(page)).toBeFocused()

      await duzenleDugme(page, 'Aras Tekstil').click()
      await kart(page).getByLabel('Şehir', { exact: true }).fill('Bursa')
      await kart(page).getByRole('button', { name: 'Kaydet' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
      await expect(duzenleDugme(page, 'Aras Tekstil')).toBeFocused()
      await duzenleDugme(page, 'Aras Tekstil').click()
      await expect(kart(page).getByLabel('Şehir', { exact: true })).toHaveValue('Bursa')
    })

    test('yeni kayıt: yazılanlar varken Escape, Vazgeç, Kapat ve arka plan uyarır; vazgeçilirse kayıt eklenmez', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).click()
      await kart(page).getByLabel('Ünvan').fill('Yarım Kalan Cari')

      await page.keyboard.press('Escape')
      await uyariBekle(page)
      // Uyarı açıkken Escape düzenlemeye döndürür, kartı kapatmaz.
      await page.keyboard.press('Escape')
      await expect(uyari(page)).toHaveCount(0)
      await expect(kart(page).getByLabel('Ünvan')).toHaveValue('Yarım Kalan Cari')
      expect(await odakKartta(page)).toBe(true)

      await kart(page).getByRole('button', { name: 'Vazgeç' }).click()
      await uyariBekle(page)
      await don(page)
      await kart(page).getByRole('button', { name: 'Kapat' }).click()
      await uyariBekle(page)
      await don(page)
      if (masaustu) {
        await page.locator('.perde').click({ position: { x: 20, y: 20 } })
        await uyariBekle(page)
        await don(page)
      }
      await expect(kart(page).getByLabel('Ünvan')).toHaveValue('Yarım Kalan Cari')

      // Uyarıda odak iki düğme arasında döner.
      await page.keyboard.press('Escape')
      await uyariBekle(page)
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab')
        expect(await odakUyarida(page), `${i + 1}. sekme`).toBe(true)
      }
      await uyari(page).getByRole('button', { name: 'Değişiklikleri sil ve kapat' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
      await expect(satirlar(page)).toHaveCount(1)
      await expect(page.getByText('Yarım Kalan Cari')).toHaveCount(0)
      await expect(yeniDugme(page)).toBeFocused()
      // Yeniden açılan kart boştur.
      await yeniDugme(page).click()
      await expect(kart(page).getByLabel('Ünvan')).toHaveValue('')
    })

    test('eski kayıt: değişiklik varken kapatma uyarır; vazgeçilirse kayıt değişmez', async ({ page }) => {
      await hazirla(page)
      await duzenleDugme(page, 'Aras Tekstil').click()
      await kart(page).getByLabel('Vade (gün)').fill('90')
      await kart(page).getByRole('button', { name: 'Adres ekle' }).click()

      for (const kapat of [() => page.keyboard.press('Escape'), () => kart(page).getByRole('button', { name: 'Vazgeç' }).click(), () => kart(page).getByRole('button', { name: 'Kapat' }).click()]) {
        await kapat()
        await uyariBekle(page)
        await don(page)
      }
      if (masaustu) {
        await page.locator('.perde').click({ position: { x: 20, y: 20 } })
        await uyariBekle(page)
        await don(page)
      }
      await expect(kart(page).getByLabel('Vade (gün)')).toHaveValue('90')

      await page.keyboard.press('Escape')
      await uyariBekle(page)
      await uyari(page).getByRole('button', { name: 'Değişiklikleri sil ve kapat' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(duzenleDugme(page, 'Aras Tekstil')).toBeFocused()
      await page.reload()
      await duzenleDugme(page, 'Aras Tekstil').click()
      await expect(kart(page).getByLabel('Vade (gün)')).toHaveValue('30')
      await expect(kart(page).getByLabel('1. adresin adı')).toHaveCount(0)

      // Değiştirip eski haline getirilen alan "değişiklik" sayılmaz.
      await kart(page).getByLabel('Vade (gün)').fill('45')
      await kart(page).getByLabel('Vade (gün)').fill('30')
      await page.keyboard.press('Escape')
      await expect(kart(page)).toHaveCount(0)
      await expect(uyari(page)).toHaveCount(0)
    })

    test('ayrılma: geri tuşu ve sayfadan çıkış kaydedilmemiş değişiklikte uyarır', async ({ page }) => {
      const cikisEngelli = () => page.evaluate(() => {
        const e = new Event('beforeunload', { cancelable: true })
        window.dispatchEvent(e)
        return e.defaultPrevented
      })
      await hazirla(page)
      expect(await cikisEngelli()).toBe(false)
      // Değişiklik yokken geri tuşu yalnızca kartı kapatır; sayfada kalınır.
      await yeniDugme(page).click()
      expect(await cikisEngelli()).toBe(false)
      await page.goBack()
      await expect(kart(page)).toHaveCount(0)
      await expect(page).toHaveURL(/\/cariler$/)
      await expect(satir(page, /Aras Tekstil/)).toBeVisible()

      // Değişiklik varken geri tuşu uyarır; kart ve yazılanlar yerinde kalır.
      await yeniDugme(page).click()
      await kart(page).getByLabel('Ünvan').fill('Yarım Kalan Cari')
      expect(await cikisEngelli()).toBe(true)
      await page.goBack()
      await uyariBekle(page)
      await expect(page).toHaveURL(/\/cariler$/)
      await don(page)
      await expect(kart(page).getByLabel('Ünvan')).toHaveValue('Yarım Kalan Cari')
      await page.goBack()
      await uyariBekle(page)
      await uyari(page).getByRole('button', { name: 'Değişiklikleri sil ve kapat' }).click()
      await expect(kart(page)).toHaveCount(0)
      await expect(page).toHaveURL(/\/cariler$/)
      expect(await cikisEngelli()).toBe(false)
      await expect(satirlar(page)).toHaveCount(1)

      // Kaydettikten sonra geri tuşu Cariler'den önceki sayfaya götürür (kart kalıntısı bırakmaz).
      await cariEkle(page, 'Nova Kimya')
      expect(await cikisEngelli()).toBe(false)
      await page.goBack()
      await expect(page).not.toHaveURL(/\/cariler$/)
    })

    test('yalnızca klavyeyle: aç, yaz, Enter ile kaydet; düzenlemede Escape ile uyarıdan vazgeç', async ({ page }) => {
      await hazirla(page)
      await yeniDugme(page).focus()
      await page.keyboard.press('Enter')
      await expect(kart(page).getByLabel('Ünvan')).toBeFocused()
      await page.keyboard.type('Ege Gıda')
      await page.keyboard.press('Enter')
      await expect(kart(page)).toHaveCount(0)
      await expect(satir(page, /Ege Gıda/)).toBeVisible()
      await expect(yeniDugme(page)).toBeFocused()

      await duzenleDugme(page, 'Ege Gıda').focus()
      await page.keyboard.press('Enter')
      await expect(kart(page).getByLabel('Ünvan')).toBeFocused()
      await page.keyboard.type(' Paz.')
      await page.keyboard.press('Escape')
      await uyariBekle(page)
      await page.keyboard.press('Tab')
      await expect(uyari(page).getByRole('button', { name: 'Değişiklikleri sil ve kapat' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(kart(page)).toHaveCount(0)
      await expect(duzenleDugme(page, 'Ege Gıda')).toBeFocused()
      await expect(page.getByText('Ege Gıda Paz.')).toHaveCount(0)
    })
  })
}
