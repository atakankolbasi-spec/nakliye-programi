import test from 'node:test'
import assert from 'node:assert/strict'
import { surusPlani, surusDakikasi, KURAL } from './surus-plani.js'
import { seferMaliyeti, onerilenFiyat, fiyatDegerlendir, maliyetPaylari } from './teklif-hesabi.js'
import { belgeDurumlari, belgeOzeti, seferEngelleri, gecisBelgesiStoku } from './belge-uyari.js'
import { tabloOku, tarihOku, sayiOku, aktarimHazirla } from './toplu-aktarim.js'

const cikis = '2026-12-29T06:00:00Z'
const ozet = (p) => p.adimlar.map((a) => `${a.tur[0]}${a.dakika}`).join(' ')

test('sürüş planı: 4 saate kadar mola yok', () => {
  const p = surusPlani({ surusDakika: 240, cikis })
  assert.equal(ozet(p), 's240')
  assert.equal(p.varis.toISOString(), '2026-12-29T10:00:00.000Z')
  assert.equal(p.gun, 1)
})
test('sürüş planı: 9 saat sürüşte bir mola', () => {
  const p = surusPlani({ surusDakika: 540, cikis })
  assert.equal(ozet(p), 's270 m45 s270')
  assert.equal(p.toplamDakika, 585)
})
test('sürüş planı: 10 saatlik gün hakkı kullanılır, ikinci mola verilir', () => {
  const p = surusPlani({ surusDakika: 600, cikis })
  assert.equal(ozet(p), 's270 m45 s270 m45 s60')
  assert.deepEqual([p.uzunGun, p.gun, p.toplamDakika], [1, 1, 690])
})
test('sürüş planı: hak yokken 9 saat sürüş ve 11 saat dinlenme', () => {
  const p = surusPlani({ surusDakika: 1080, cikis, uzunGunHakki: 0, kisaDinlenmeHakki: 0 })
  assert.equal(ozet(p), 's270 m45 s270 d660 s270 m45 s270')
  assert.deepEqual([p.gun, p.dinlenmeDakika, p.toplamDakika], [2, 660, 1830])
})
test('sürüş planı: haklar varken uzun gün ve kısa dinlenme', () => {
  const p = surusPlani({ surusDakika: 1080, cikis })
  assert.equal(ozet(p), 's270 m45 s270 m45 s60 d540 s270 m45 s210')
  assert.deepEqual([p.uzunGun, p.kisaDinlenme, p.toplamDakika], [1, 1, 1755])
})
test('sürüş planı: çift sürücüde mola yok, 20 saatten sonra dinlenme', () => {
  assert.equal(ozet(surusPlani({ surusDakika: 1200, cikis, ciftSurucu: true })), 's1200')
  const p = surusPlani({ surusDakika: 1500, cikis, ciftSurucu: true })
  assert.equal(ozet(p), 's1200 d540 s300')
  assert.equal(p.kisaDinlenme, 0)
})
test('sürüş planı: 45 dakikayı bulan bekleme mola sayılır', () => {
  const p = surusPlani({ surusDakika: 300, cikis, beklemeler: [{ sonraDakika: 120, dakika: 60, ad: 'Yükleme' }] })
  assert.equal(ozet(p), 's120 b60 s180')
  assert.equal(p.adimlar[1].ad, 'Yükleme')
  assert.equal(p.beklemeDakika, 60)
})
test('sürüş planı: kısa bekleme mola sayılmaz', () => {
  assert.equal(ozet(surusPlani({ surusDakika: 300, cikis, beklemeler: [{ sonraDakika: 120, dakika: 20 }] })), 's120 b20 s150 m45 s30')
})
test('sürüş planı: uzun gümrük beklemesi çalışma gününü doldurur', () => {
  const p = surusPlani({ surusDakika: 540, cikis, uzunGunHakki: 0, kisaDinlenmeHakki: 0, beklemeler: [{ sonraDakika: 270, dakika: 480, ad: 'Gümrük' }] })
  assert.equal(ozet(p), 's270 b480 s30 d660 s240')
  assert.deepEqual([p.gun, p.toplamDakika], [2, 1680])
})
test('sürüş planı: 9 saati bulan bekleme günlük dinlenme sayılır', () => {
  const p = surusPlani({ surusDakika: 1080, cikis, uzunGunHakki: 0, kisaDinlenmeHakki: 0, beklemeler: [{ sonraDakika: 540, dakika: 600 }] })
  assert.equal(ozet(p), 's270 m45 s270 b600 s270 m45 s270')
  assert.equal(p.gun, 2)
})
test('sürüş planı: her sürede kurallar korunur', () => {
  for (let s = 0; s <= 6000; s += 37) {
    for (const ek of [{}, { uzunGunHakki: 0, kisaDinlenmeHakki: 0 }, { beklemeler: [{ sonraDakika: Math.floor(s / 2), dakika: 200 }] }]) {
      const p = surusPlani({ surusDakika: s, cikis, ...ek })
      assert.equal(p.surusDakika, s)
      assert.equal(p.toplamDakika, p.surusDakika + p.molaDakika + p.dinlenmeDakika + p.beklemeDakika)
      let kesintisiz = 0, gunluk = 0, uzun = 0, gunBasi = p.adimlar[0]?.baslangic.getTime() ?? 0
      for (const a of p.adimlar) {
        const gunSonu = a.tur === 'dinlenme' || (a.tur === 'bekleme' && a.dakika >= KURAL.kisaDinlenme)
        if (a.tur === 'surus') { kesintisiz += a.dakika; gunluk += a.dakika }
        else if (a.tur === 'mola' || a.dakika >= KURAL.mola) kesintisiz = 0
        assert.ok(kesintisiz <= KURAL.kesintisiz, `kesintisiz ${kesintisiz} (${s})`)
        assert.ok(gunluk <= KURAL.uzunGunluk, `günlük ${gunluk} (${s})`)
        if (gunSonu) {
          // Dinlenme, çalışma gününün başından sonraki 24 saat içinde biter.
          if (a.tur === 'dinlenme') assert.ok(a.bitis.getTime() - gunBasi <= 1440 * 60000, `24 saat (${s})`)
          if (gunluk > KURAL.gunluk) uzun++
          gunluk = 0; kesintisiz = 0; gunBasi = a.bitis.getTime()
        }
      }
      if (gunluk > KURAL.gunluk) uzun++
      assert.ok(uzun <= KURAL.uzunHak && p.kisaDinlenme <= KURAL.kisaHak, `haklar (${s})`)
    }
  }
})
test('sürüş planı: geçersiz girdi reddedilir', () => {
  assert.throws(() => surusPlani({ surusDakika: -1, cikis }), /gecersiz_sure/)
  assert.throws(() => surusPlani({ surusDakika: 60, cikis: 'yarın' }), /gecersiz_tarih/)
  assert.equal(surusDakikasi(700, 70), 600)
  assert.throws(() => surusDakikasi(100, 0), /gecersiz_sure/)
})

test('sefer maliyeti: yakıt, harcırah, araç ve kurlu kalemler', () => {
  const m = seferMaliyeti({ km: 2000, bosDonusKm: 500, tuketim: 30, yakitFiyati: 45, gun: 5, harcirahGunluk: 1500, aracGunluk: 2000,
    kalemler: [{ ad: 'Köprü', tutar: 1000 }, { ad: 'Vinyet', tutar: 100, kur: 36 }] })
  assert.deepEqual([m.toplamKm, m.yakit, m.harcirah, m.arac, m.diger, m.toplam, m.kmBasi], [2500, 33750, 7500, 10000, 4600, 55850, 22.34])
  assert.ok(Math.abs(m.yukluKmBasi - 27.93) < 0.011)
  assert.equal(seferMaliyeti({ km: 0, tuketim: 30, yakitFiyati: 45 }).kmBasi, 0)
  assert.throws(() => seferMaliyeti({ km: -5, tuketim: 30, yakitFiyati: 45 }), /gecersiz_km/)
  assert.throws(() => seferMaliyeti({ km: 5, tuketim: 30, yakitFiyati: 45, kalemler: [{ ad: 'x', tutar: 1, kur: 0 }] }), /gecersiz_kur/)
})
test('teklif: önerilen fiyat ve fiyat değerlendirme', () => {
  assert.deepEqual(onerilenFiyat(80000, 20), { fiyat: 100000, kar: 20000, marjYuzde: 20 })
  assert.deepEqual(onerilenFiyat(80000, 0), { fiyat: 80000, kar: 0, marjYuzde: 0 })
  assert.throws(() => onerilenFiyat(80000, 100), /gecersiz_marj/)
  assert.deepEqual(fiyatDegerlendir(80000, 100000), { kar: 20000, marjYuzde: 20, zarar: false, basabas: 80000 })
  assert.deepEqual(fiyatDegerlendir(80000, 70000), { kar: -10000, marjYuzde: -14.29, zarar: true, basabas: 80000 })
  assert.equal(fiyatDegerlendir(80000, 0).marjYuzde, 0)
})
test('parsiyel maliyet payı: tutulan yere göre, kuruş kaybı olmadan', () => {
  assert.deepEqual(maliyetPaylari(1000, [{ id: 'a', ldm: 2 }, { id: 'b', ldm: 4 }, { id: 'c', ldm: 4 }]).map((p) => p.pay), [200, 400, 400])
  const uc = maliyetPaylari(100, [{ id: 'a', palet: 5 }, { id: 'b', palet: 5 }, { id: 'c', palet: 5 }])
  assert.deepEqual(uc.map((p) => p.pay), [33.33, 33.33, 33.34])
  assert.equal(uc[0].olcu, 'palet')
  assert.equal(maliyetPaylari(100, [{ id: 'a', ldm: 2, palet: 4 }, { id: 'b', palet: 6 }])[0].pay, 40)
  assert.deepEqual(maliyetPaylari(90, [{ id: 'a' }, { id: 'b', kg: 5 }]).map((p) => [p.pay, p.olcu]), [[45, 'esit'], [45, 'esit']])
  assert.deepEqual(maliyetPaylari(90, []), [])
})

test('belge uyarıları: en acil en üstte', () => {
  const d = belgeDurumlari([
    { id: '1', sahip: '34 ABC 123', tur: 'muayene', bitis: '2027-06-01' },
    { id: '2', sahip: 'Ahmet Aras', tur: 'ehliyet', bitis: '2027-01-03' },
    { id: '3', sahip: '34 ABC 123', tur: 'sigorta', bitis: '2026-12-20' },
    { id: '4', sahip: 'Ahmet Aras', tur: 'vize', bitis: '2027-01-20' },
    { id: '5', sahip: 'Hasan Çelik', tur: 'pasaport', bitis: '' },
    { id: '6', sahip: '06 ANK 06', tur: 'muayene', bitis: '2026-12-29' },
  ], '2026-12-29T15:00:00Z')
  assert.deepEqual(d.map((x) => [x.id, x.durum, x.kalanGun]), [['3', 'gecti', -9], ['6', 'kritik', 0], ['2', 'kritik', 5], ['4', 'yakin', 22], ['5', 'tarihsiz', null], ['1', 'tamam', 154]])
  assert.deepEqual(belgeOzeti(d), { gecti: 1, kritik: 2, yakin: 1, tarihsiz: 1, tamam: 1 })
  assert.deepEqual(seferEngelleri(d, 7).map((x) => [x.id, x.neden]), [['3', 'suresi_gecmis'], ['6', 'seferde_dolacak'], ['2', 'seferde_dolacak']])
  assert.throws(() => belgeDurumlari([{ id: '1', sahip: 'x', tur: 'y', bitis: 'bozuk' }], '2026-12-29'), /gecersiz_tarih/)
})
test('geçiş belgesi stoku: kalan, az, bitti, eksik ve süresi geçen', () => {
  const s = gecisBelgesiStoku(
    [{ id: '1', ulke: 'Rusya', tur: 'İkili', adet: 10 }, { id: '2', ulke: 'Almanya', tur: 'UBAK', adet: 2, sonGecerlilik: '2026-01-31' },
     { id: '3', ulke: 'Almanya', tur: 'ubak', adet: 5, sonGecerlilik: '2027-01-31' }, { id: '4', ulke: 'İtalya', tur: 'İkili', adet: 1 }],
    [{ ulke: 'rusya', tur: 'ikili', adet: 8 }, { ulke: 'Bulgaristan', tur: 'Transit' }, { ulke: 'İtalya', tur: 'İkili' }], '2026-12-29')
  assert.deepEqual(s.map((x) => [x.ulke, x.kalan, x.durum, x.suresiGecen]),
    [['Bulgaristan', -1, 'eksik', 0], ['İtalya', 0, 'bitti', 0], ['Rusya', 2, 'az', 0], ['Almanya', 5, 'yeterli', 2]])
  assert.throws(() => gecisBelgesiStoku([{ id: '1', ulke: 'x', tur: 'y', adet: 0 }], [], '2026-12-29'), /gecersiz_adet/)
})

test('tablo okuma: ayırıcı kendiliğinden bulunur, tırnaklı hücre korunur', () => {
  assert.deepEqual(tabloOku('Plaka\tDorse\r\n34 ABC 123\t34 DRS 1\r\n\r\n'), [['Plaka', 'Dorse'], ['34 ABC 123', '34 DRS 1']])
  assert.deepEqual(tabloOku('\uFEFFAd;Şehir\n"Aras; Tekstil ""A.Ş.""";Bursa\n'), [['Ad', 'Şehir'], ['Aras; Tekstil "A.Ş."', 'Bursa']])
  assert.deepEqual(tabloOku('a,b\n"çok\nsatırlı",2'), [['a', 'b'], ['çok\nsatırlı', '2']])
  assert.deepEqual(tabloOku(''), [])
})
test('tarih ve sayı okuma', () => {
  assert.deepEqual(['31.12.2026', '1/2/2027', '2027-03-05', '', '31.02.2027', 'yarın'].map(tarihOku), ['2026-12-31', '2027-02-01', '2027-03-05', null, undefined, undefined])
  assert.deepEqual(['24.000', '24000', '24.000,50', '24,5', '24.5', '', '12a', '1.2.3'].map(sayiOku), [24000, 24000, 24000.5, 24.5, 24.5, null, undefined, undefined])
})
test('toplu aktarım: araçlar, hatalı satırlar ayrılır', () => {
  const r = aktarimHazirla('araclar', [
    'Plaka;Dorse;Kapasite;Muayene Tarihi;Not',
    '34 abc 123;34 drs 456;24.000;15.03.2027;iyi',
    '35 OZY 10;;;;',
    '34ABC123;;;;',
    ';34 DRS 9;;;',
    '06 ANK 06;;çok;;',
    '07 ANT 07;;;32.01.2027;',
    '16 BRS 16;;;;',
  ].join('\n'), ['16brs16'])
  assert.deepEqual(r.kayitlar, [
    { plaka: '34 ABC 123', dorse_plaka: '34 DRS 456', kapasite_kg: 24000, muayene: '2027-03-15' },
    { plaka: '35 OZY 10' },
  ])
  assert.deepEqual(r.hatalar.map((h) => [h.satir, h.alan, h.neden]), [[4, 'plaka', 'tekrar'], [5, 'plaka', 'bos'], [6, 'kapasite_kg', 'sayi'], [7, 'muayene', 'tarih'], [8, 'plaka', 'tekrar']])
  assert.deepEqual([r.taninmayan, r.toplam], [['Not'], 7])
})
test('toplu aktarım: sürücüler ve müşteriler, Türkçe başlıklar', () => {
  const s = aktarimHazirla('suruculer', 'SÜRÜCÜ ADI\tCep\tEhliyet Bitiş\nAhmet  Aras\t0532 000 00 00\t01.06.2028\nA\t\t\n')
  assert.deepEqual(s.kayitlar, [{ ad: 'Ahmet Aras', telefon: '0532 000 00 00', ehliyet_bitis: '2028-06-01' }])
  assert.deepEqual(s.hatalar.map((h) => [h.satir, h.neden]), [[3, 'uzunluk']])
  const m = aktarimHazirla('musteriler', 'Unvan,İl,Vade\nAras Tekstil,Bursa,45\nARAS TEKSTİL,İzmir,30\nEge Seramik,İzmir,45,5\n')
  assert.deepEqual(m.kayitlar, [{ ad: 'Aras Tekstil', sehir: 'Bursa', vade_gun: 45 }, { ad: 'Ege Seramik', sehir: 'İzmir', vade_gun: 45 }])
  assert.deepEqual(m.hatalar.map((h) => [h.satir, h.neden]), [[3, 'tekrar']])
})
test('toplu aktarım: zorunlu başlık yoksa ya da tablo boşsa hiçbir şey aktarılmaz', () => {
  assert.deepEqual(aktarimHazirla('araclar', 'Dorse;Kapasite\n34 DRS 1;24000').hatalar, [{ satir: 1, alan: 'plaka', neden: 'baslik_yok', deger: '' }])
  assert.equal(aktarimHazirla('araclar', '  \n').hatalar[0].neden, 'bos')
  assert.throws(() => aktarimHazirla('faturalar', 'a'), /gecersiz_tur/)
})
