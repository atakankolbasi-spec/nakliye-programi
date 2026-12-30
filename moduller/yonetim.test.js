import test from 'node:test'
import assert from 'node:assert/strict'
import { seferKari, karne, tasiyiciKarnesi } from './karlilik.js'
import { yakitOzeti } from './yakit.js'
import { bakimDurumlari, lastikDurumlari, bakimGideri } from './bakim.js'
import { surucuHakedisi } from './hakedis.js'
import { sabahOzeti, gostergeler } from './ozet.js'
import { nakitAkisi, vadeTakvimi } from './nakit.js'
import { kapiBeklemeleri, beklenenBekleme, donusYukleri } from './sinir.js'
import { tcmbKurlari, cevir } from './kur.js'
import { cmrSorumlulukSiniri, ihbarSonTarihi, adimGecerli } from './hasar.js'
import { metin, durumAdi, durumBildirimi } from './dil.js'

const seferler = [
  { id: 's1', arac: '34 ABC 123', surucu: 'Ahmet', hat: 'TR-DE', km: 2000, bosKm: 500, maliyet: 60000,
    yukler: [{ musteri: 'Aras', tutar: 50000, ldm: 6 }, { musteri: 'Ege', tutar: 40000, ldm: 4 }] },
  { id: 's2', arac: '34 ABC 123', surucu: 'Hasan', hat: 'TR-DE', km: 2000, bosKm: 0, maliyet: 55000, yukler: [{ musteri: 'Ege', tutar: 50000, ldm: 13.6 }] },
  { id: 's3', arac: '35 OZY 10', surucu: 'Ahmet', hat: 'TR-IT', km: 1500, bosKm: 1500, maliyet: 40000, yukler: [{ musteri: 'Aras', tutar: 70000, palet: 33 }] },
]
test('kârlılık: sefer kârı', () => {
  assert.deepEqual(seferKari(seferler[0]), { id: 's1', gelir: 90000, maliyet: 60000, kar: 30000, marjYuzde: 33.33, zarar: false, km: 2500, kmBasiKar: 12, bosKmYuzde: 20 })
  assert.deepEqual([seferKari(seferler[1]).kar, seferKari(seferler[1]).zarar], [-5000, true])
  assert.equal(seferKari({ id: 'x', maliyet: 0, yukler: [] }).marjYuzde, 0)
})
test('kârlılık: araç, sürücü ve hat karnesi', () => {
  assert.deepEqual(karne(seferler, 'arac').map((x) => [x.ad, x.sefer, x.gelir, x.kar, x.zararliSefer]), [['35 OZY 10', 1, 70000, 30000, 0], ['34 ABC 123', 2, 140000, 25000, 1]])
  assert.deepEqual(karne(seferler, 'surucu').map((x) => [x.ad, x.kar, x.kmBasiKar]), [['Ahmet', 60000, 10.91], ['Hasan', -5000, -2.5]])
  assert.deepEqual(karne(seferler, 'hat').map((x) => [x.ad, x.kar]), [['TR-IT', 30000], ['TR-DE', 25000]])
})
test('kârlılık: müşteri karnesinde maliyet tutulan yere göre paylaşılır', () => {
  // s1: 60.000 maliyet 6 ve 4 metreye göre 36.000 / 24.000 bölünür.
  assert.deepEqual(karne(seferler, 'musteri').map((x) => [x.ad, x.sefer, x.gelir, x.maliyet, x.kar, x.zararliSefer]),
    [['Aras', 2, 120000, 76000, 44000, 0], ['Ege', 2, 90000, 79000, 11000, 1]])
})
test('taşıyıcı karnesi: zamanında teslim, hasar ve puan', () => {
  const k = tasiyiciKarnesi([
    { tasiyici: 'Öz-Yol', planlananTeslim: '2026-12-10', gercekTeslim: '2026-12-10T18:00:00Z', maliyet: 30000, km: 1000 },
    { tasiyici: 'Öz-Yol', planlananTeslim: '2026-12-12', gercekTeslim: '2026-12-14', hasar: true, maliyet: 20000, km: 1000 },
    { tasiyici: 'Hızlı', planlananTeslim: '2026-12-12', gercekTeslim: '2026-12-11' }, { tasiyici: 'Yeni' }])
  assert.deepEqual(k.map((x) => [x.ad, x.is, x.zamanindaYuzde, x.hasarYuzde, x.kmBasiMaliyet, x.puan]),
    [['Hızlı', 1, 100, 0, null, 100], ['Yeni', 1, null, 0, null, 100], ['Öz-Yol', 2, 50, 50, 25, 50]])
})

test('yakıt: tam depo yöntemiyle tüketim ve uyarı', () => {
  const a = (arac, tarih, km, litre, ek = {}) => ({ arac, tarih, km, litre, tutar: litre * 45, ...ek })
  const o = yakitOzeti([
    a('A', '2026-12-01', 100000, 500), a('A', '2026-12-05', 101000, 300), a('A', '2026-12-09', 102000, 310),
    a('A', '2026-12-12', 102500, 100, { tamDepo: false }), a('A', '2026-12-15', 103000, 300),
    a('B', '2026-12-01', 50000, 400), a('B', '2026-12-08', 51000, 290)])
  const A = o.find((x) => x.arac === 'A'), B = o.find((x) => x.arac === 'B')
  assert.deepEqual(A.araliklar.map((x) => [x.km, x.litre, x.tuketim]), [[1000, 300, 30], [1000, 310, 31], [1000, 400, 40]])
  assert.deepEqual([A.km, A.litre, A.ortalama, A.son, A.kmBasiMaliyet, A.fazlaYuzde, A.uyari], [3000, 1010, 33.7, 40, 15.15, 31.1, true])
  assert.deepEqual([B.ortalama, B.son, B.fazlaYuzde, B.uyari], [29, 29, null, false])
  assert.equal(o[0].arac, 'A')
  assert.equal(yakitOzeti([a('B', '2026-12-01', 50000, 400), a('B', '2026-12-08', 51000, 350)], { beklenen: { B: 30 } })[0].uyari, true)
  assert.equal(yakitOzeti([a('C', '2026-12-01', 10, 400)])[0].ortalama, null)
  assert.throws(() => yakitOzeti([a('C', '2026-12-01', 10, 0)]), /gecersiz_kayit/)
})

test('bakım: kilometre ya da tarih, hangisi önce dolarsa', () => {
  const d = bakimDurumlari([
    { id: 'yag', arac: 'A', ad: 'Yağ', kmAralik: 40000, gunAralik: 365, sonKm: 100000, sonTarih: '2026-06-01' },
    { id: 'fren', arac: 'A', ad: 'Fren', kmAralik: 30000, sonKm: 100000 },
    { id: 'klima', arac: 'B', ad: 'Klima', gunAralik: 365, sonTarih: '2025-12-20' },
    { id: 'tako', arac: 'B', ad: 'Takograf', gunAralik: 730, sonTarih: '2025-01-05' },
    { id: 'x', arac: 'C', ad: 'Bilinmeyen', kmAralik: 10000 }], { A: 128500, B: 5000 }, '2026-12-29')
  assert.deepEqual(d.map((x) => [x.id, x.kalanKm, x.kalanGun, x.durum]),
    [['klima', null, -9, 'gecti'], ['tako', null, 7, 'yakin'], ['fren', 1500, null, 'yakin'], ['yag', 11500, 154, 'tamam'], ['x', null, null, 'bilinmiyor']])
})
test('lastik: kalan ömür ve diş derinliği', () => {
  const l = lastikDurumlari([
    { id: '1', arac: 'A', konum: 'Ön sol', takilmaKm: 100000, omurKm: 120000 },
    { id: '2', arac: 'A', konum: 'Ön sağ', takilmaKm: 20000, omurKm: 120000 },
    { id: '3', arac: 'A', konum: 'Arka', takilmaKm: 120000, omurKm: 120000, disMm: 2.5 },
    { id: '4', arac: 'A', konum: 'Dorse', takilmaKm: 125000, omurKm: 120000, disMm: 1.2 },
    { id: '5', arac: 'A', konum: 'Dorse 2', takilmaKm: 0, omurKm: 120000 }], { A: 128500 })
  assert.deepEqual(l.map((x) => [x.id, x.kalanKm, x.kalanYuzde, x.durum]),
    [['5', -8500, 0, 'gecti'], ['4', 116500, 97, 'gecti'], ['2', 11500, 10, 'yakin'], ['3', 111500, 93, 'yakin'], ['1', 91500, 76, 'tamam']])
  assert.equal(l[1].yasalSinirAltinda, true)
  assert.deepEqual(bakimGideri([{ arac: 'A', tutar: 5000 }, { arac: 'B', tutar: 9000 }, { arac: 'A', tutar: 2500 }], { A: 15000 }),
    [{ arac: 'B', tutar: 9000, kmBasi: null }, { arac: 'A', tutar: 7500, kmBasi: 0.5 }])
})

test('hakediş: prim, harcırah, avans ve kesinti', () => {
  const h = surucuHakedisi({
    seferler: [{ id: 's1', gun: 6, yurtDisiGun: 4, km: 4000 }, { id: 's2', gun: 2, km: 900, prim: 1000 }],
    ayar: { seferPrimi: 3000, kmBasiPrim: 0.5, gunlukHarcirah: 500, yurtDisiHarcirah: 1500, sabitUcret: 30000 },
    ekler: [{ ad: 'Bayram', tutar: 2000 }], avanslar: [{ tutar: 10000 }], kesintiler: [{ ad: 'Trafik cezası', tutar: 1500 }] })
  assert.deepEqual(h.kalemler, [{ id: 's1', prim: 3000, kmPrimi: 2000, harcirah: 7000, toplam: 12000 }, { id: 's2', prim: 1000, kmPrimi: 450, harcirah: 1000, toplam: 2450 }])
  assert.deepEqual([h.sefer, h.gun, h.km, h.seferToplam, h.brut, h.avans, h.kesinti, h.net, h.borclu], [2, 8, 4900, 14450, 46450, 10000, 1500, 34950, false])
  assert.equal(surucuHakedisi({ seferler: [], avanslar: [{ tutar: 500 }] }).borclu, true)
  assert.throws(() => surucuHakedisi({ seferler: [{ id: 'x', gun: -1 }] }), /gecersiz_gun/)
})

test('sabah özeti: bugün neye bakmalı', () => {
  const o = sabahOzeti({ bugun: '2026-12-29T07:00:00Z',
    seferler: [
      { id: '1', durum: 'planlandi', cikisTarihi: '2026-12-29' }, { id: '2', durum: 'planlandi', cikisTarihi: '2026-12-27' },
      { id: '3', durum: 'yolda', teslimTarihi: '2026-12-29' }, { id: '4', durum: 'yolda', teslimTarihi: '2026-12-26' },
      { id: '5', durum: 'yuklendi', teslimTarihi: '2026-12-28' }, { id: '6', durum: 'teslim', teslimTarihi: '2026-12-20' }, { id: '7', durum: 'iptal', cikisTarihi: '2026-12-29' }],
    alacaklar: [{ id: 'a', musteri: 'Aras', kalan: 5000, vade: '2026-12-29' }, { id: 'b', musteri: 'Ege', kalan: 7000, vade: '2026-12-01' }, { id: 'c', musteri: 'Ege', kalan: 0, vade: '2026-11-01' }, { id: 'd', musteri: 'X', kalan: 900 }],
    belgeler: [{ durum: 'gecti' }, { durum: 'kritik' }, { durum: 'kritik' }, { durum: 'tamam' }], bakimlar: [{ durum: 'yakin' }] })
  assert.deepEqual(o.ozet, { yolda: 3, bugunCikan: 1, cikisiGeciken: 1, bugunTeslim: 1, teslimiGeciken: 2, vadesiBugunTutar: 5000, vadesiGecenTutar: 7000, vadesiGecenAdet: 1,
    belgeGecti: 1, belgeKritik: 2, bakimGecti: 0, bakimYakin: 1 })
  assert.deepEqual(o.teslimiGeciken.map((s) => [s.id, s.gecikmeGun]), [['4', 3], ['5', 1]])
  assert.deepEqual(o.uyarilar.map((u) => u.tur), ['teslimiGeciken', 'belgeGecti', 'cikisiGeciken', 'vadesiGecen', 'belgeKritik', 'bakimYakin'])
  assert.deepEqual(sabahOzeti({ bugun: '2026-12-29' }).uyarilar, [])
})
test('göstergeler: ciro, doluluk, boş kilometre, tahsilat süresi', () => {
  const g = gostergeler({ hedefCiro: 400000,
    seferler: [{ gelir: 100000, maliyet: 70000, km: 2000, bosKm: 500, ldm: 13.6, planlananTeslim: '2026-12-10', gercekTeslim: '2026-12-10' },
      { gelir: 60000, maliyet: 50000, km: 1500, bosKm: 0, ldm: 6.8, planlananTeslim: '2026-12-10', gercekTeslim: '2026-12-12' }, { gelir: 40000, maliyet: 30000 }],
    tahsilatlar: [{ faturaTarihi: '2026-11-01', odemeTarihi: '2026-12-01', tutar: 30000 }, { faturaTarihi: '2026-11-01', odemeTarihi: '2026-12-31', tutar: 10000 }] })
  assert.deepEqual(g, { sefer: 3, ciro: 200000, maliyet: 150000, kar: 50000, marjYuzde: 25, kmBasiGelir: 50, bosKmYuzde: 12.5, dolulukYuzde: 75, zamanindaTeslimYuzde: 50, tahsilatGun: 37.5, hedefYuzde: 50 })
  assert.deepEqual([gostergeler({ seferler: [] }).dolulukYuzde, gostergeler({ seferler: [] }).marjYuzde], [null, 0])
})

test('nakit akışı: haftalık tahmin, geciken kalemler, açık haftası', () => {
  const k = (id, yon, tutar, vade, ek = {}) => ({ id, tur: 'cek', yon, tutar, vade, ...ek })
  const n = nakitAkisi([k('a', 'giris', 50000, '2026-12-30'), k('b', 'cikis', 80000, '2027-01-04'), k('c', 'cikis', 40000, '2027-01-05'),
    k('d', 'giris', 100000, '2027-01-15'), k('e', 'giris', 9000, '2026-12-01'), k('f', 'cikis', 999, '2026-12-30', { kapandi: true }), k('g', 'giris', 5, '2028-01-01')],
    { bugun: '2026-12-29', bakiye: 20000, hafta: 3 })
  assert.deepEqual(n.haftalar.map((h) => [h.baslangic, h.bitis, h.giris, h.cikis, h.bakiye, h.kalemler]),
    [['2026-12-29', '2027-01-04', 50000, 80000, -10000, ['a', 'b']], ['2027-01-05', '2027-01-11', 0, 40000, -50000, ['c']], ['2027-01-12', '2027-01-18', 100000, 0, 50000, ['d']]])
  assert.deepEqual([n.geciken, n.enDusuk, n.acikHafta], [{ giris: 9000, cikis: 0, kalemler: ['e'] }, { bakiye: -50000, hafta: 2 }, 1])
  assert.equal(nakitAkisi([], { bugun: '2026-12-29', bakiye: 5 }).acikHafta, null)
  assert.throws(() => nakitAkisi([k('x', 'yan', 5, '2026-12-30')], { bugun: '2026-12-29' }), /gecersiz_kayit/)
  assert.deepEqual(vadeTakvimi([k('a', 'giris', 5, '2027-01-20'), k('b', 'cikis', 9, '2026-12-31'), k('c', 'cikis', 7, '2026-12-20'), k('d', 'giris', 3, '2027-01-05'), k('e', 'giris', 3, '2027-01-05', { kapandi: true })], '2026-12-29')
    .map((x) => [x.id, x.kalanGun, x.durum]), [['c', -9, 'gecti'], ['b', 2, 'kritik'], ['d', 7, 'yakin'], ['a', 22, 'ileride']])
})

test('sınır kapısı beklemeleri ve sürüş planına aktarım', () => {
  const k = (kapi, giris, saat, yon = 'cikis') => ({ kapi, yon, giris, cikis: new Date(new Date(giris).getTime() + saat * 3600000).toISOString() })
  const b = kapiBeklemeleri([k('Kapıkule', '2026-12-01T08:00:00Z', 4), k('kapıkule ', '2026-12-05T08:00:00Z', 6), k('Kapıkule', '2026-12-09T08:00:00Z', 20),
    k('Hamzabeyli', '2026-12-02T08:00:00Z', 3), k('Kapıkule', '2026-12-03T08:00:00Z', 2, 'giris'), k('Kapıkule', '2026-01-03T08:00:00Z', 90)], { sonGun: 60, bugun: '2026-12-29' })
  assert.deepEqual(b.map((x) => [x.kapi, x.yon, x.adet, x.ortalamaDk, x.medyanDk, x.enUzunDk]),
    [['Kapıkule', 'cikis', 3, 600, 360, 1200], ['Hamzabeyli', 'cikis', 1, 180, 180, 180], ['Kapıkule', 'giris', 1, 120, 120, 120]])
  assert.deepEqual([beklenenBekleme(b, 'KAPIKULE', 'cikis'), beklenenBekleme(b, 'Kapıkule', 'giris'), beklenenBekleme(b, 'İpsala')], [360, 120, null])
  assert.throws(() => kapiBeklemeleri([{ kapi: 'x', giris: '2026-12-02', cikis: '2026-12-01' }]), /gecersiz_kayit/)
})
test('dönüş yükü: aynı ülkeden, araç boşaldıktan sonraki günlerde', () => {
  const d = donusYukleri([{ arac: '34 ABC 123', ulke: 'Almanya', sehir: 'Münih', bosalma: '2026-12-29T10:00:00Z' }, { arac: '35 OZY 10', ulke: 'İtalya', bosalma: '2026-12-29', ldm: 5 }],
    [{ id: 'koln', cikisUlke: 'almanya', cikisSehir: 'Köln', tarih: '2026-12-29', tutar: 3000 }, { id: 'munih', cikisUlke: 'Almanya', cikisSehir: 'münih', tarih: '2026-12-31', tutar: 2500 },
      { id: 'gec', cikisUlke: 'Almanya', tarih: '2027-01-05' }, { id: 'once', cikisUlke: 'Almanya', tarih: '2026-12-28' }, { id: 'buyuk', cikisUlke: 'İtalya', tarih: '2026-12-30', ldm: 8 }])
  assert.deepEqual(d.map((x) => [x.arac, x.adaylar.map((a) => [a.id, a.beklemeGun, a.ayniSehir]), x.yukYok]),
    [['34 ABC 123', [['munih', 2, true], ['koln', 0, false]], false], ['35 OZY 10', [], true]])
})

test('döviz kuru: Merkez Bankası dosyası ve çevirme', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Tarih_Date Tarih="29.12.2026" Date="12/29/2026" Bulten_No="2026/250">
    <Currency CrossOrder="0" Kod="USD" CurrencyCode="USD"><Unit>1</Unit><Isim>ABD DOLARI</Isim><ForexBuying>40.0000</ForexBuying><ForexSelling>40.1000</ForexSelling></Currency>
    <Currency CrossOrder="9" Kod="EUR" CurrencyCode="EUR"><Unit>1</Unit><ForexBuying>44.0000</ForexBuying><ForexSelling>44.1100</ForexSelling></Currency>
    <Currency Kod="JPY" CurrencyCode="JPY"><Unit>100</Unit><ForexBuying>26.0000</ForexBuying><ForexSelling>26.2000</ForexSelling></Currency>
    <Currency Kod="XDR" CurrencyCode="XDR"><Unit>1</Unit><ForexBuying>55.0000</ForexBuying><ForexSelling></ForexSelling></Currency></Tarih_Date>`
  const k = tcmbKurlari(xml)
  assert.equal(k.tarih, '2026-12-29')
  assert.deepEqual(k.kurlar, { USD: { alis: 40, satis: 40.1 }, EUR: { alis: 44, satis: 44.11 }, JPY: { alis: 0.26, satis: 0.262 } })
  assert.deepEqual([cevir(100, 'EUR', 'TRY', k.kurlar), cevir(4411, 'TRY', 'EUR', k.kurlar), cevir(100, 'EUR', 'USD', k.kurlar), cevir(100, 'EUR', 'TRY', k.kurlar, 'alis'), cevir(5, 'TRY', 'TRY', k.kurlar)], [4411, 100, 110, 4400, 5])
  assert.throws(() => cevir(1, 'GBP', 'TRY', k.kurlar), /kur_yok/)
  assert.deepEqual(tcmbKurlari('bozuk'), { tarih: null, kurlar: {} })
})

test('hasar: CMR sorumluluk sınırı, ihbar süresi, dosya adımları', () => {
  assert.deepEqual(cmrSorumlulukSiniri({ kg: 1000, sdrKuru: 55, malBedeli: 600000, navlun: 120000 }), { sdr: 8330, sinir: 458150, talepEdilebilir: 458150, karsilanmayan: 141850, gecikmeSiniri: 120000 })
  assert.deepEqual(cmrSorumlulukSiniri({ kg: 1000, sdrKuru: 55, malBedeli: 100000 }), { sdr: 8330, sinir: 458150, talepEdilebilir: 100000, karsilanmayan: 0, gecikmeSiniri: null })
  assert.throws(() => cmrSorumlulukSiniri({ kg: 5, sdrKuru: 0 }), /gecersiz_kayit/)
  // 22 Aralık 2026 salı; 27 Aralık pazar sayılmaz → 7. gün 30 Aralık.
  assert.deepEqual(ihbarSonTarihi('2026-12-22', 'gorunmeyen', '2026-12-29'), { sonTarih: '2026-12-30', kalanGun: 1, gecti: false })
  assert.deepEqual(ihbarSonTarihi('2026-12-01', 'gecikme', '2026-12-29'), { sonTarih: '2026-12-22', kalanGun: -7, gecti: true })
  assert.equal(ihbarSonTarihi('2026-12-22', 'gorunur').sonTarih, '2026-12-22')
  assert.deepEqual([adimGecerli('acildi', 'ihbar_edildi'), adimGecerli('acildi', 'eksper'), adimGecerli('eksper', 'acildi'), adimGecerli('ihbar_edildi', 'kapandi'), adimGecerli('kapandi', 'kapandi'), adimGecerli('x', 'kapandi')],
    [true, false, false, true, false, false])
})

test('dil: durum adları ve müşteri bildirimi üç dilde', () => {
  assert.deepEqual(['tr', 'en', 'de', 'fr'].map((d) => durumAdi('yolda', d)), ['Yolda', 'In transit', 'Unterwegs', 'Yolda'])
  assert.deepEqual([metin('etiket', 'alici', 'de'), metin('etiket', 'yok', 'en'), durumAdi('bilinmeyen', 'en')], ['Empfänger', 'yok', 'bilinmeyen'])
  const b = { firma: 'Aras Nakliyat', no: 'SF-7', cikis: 'Bursa', varis: 'München', durum: 'sinirda', musteri: 'Müller GmbH', tahminiTeslim: '2027-01-03', baglanti: 'https://ornek.test/t/abc' }
  assert.equal(durumBildirimi({ ...b, dil: 'de' }), 'Guten Tag Müller GmbH,\nAras Nakliyat · SF-7\nBursa → München\nStatus: An der Grenze\nVoraussichtliche Zustellung: 03.01.2027\nSendungsverfolgung: https://ornek.test/t/abc')
  assert.equal(durumBildirimi({ firma: 'A', no: '1', cikis: 'X', varis: 'Y', durum: 'teslim', dil: 'en', tahminiTeslim: '2027-01-03' }), 'A · 1\nX → Y\nStatus: Delivered\nEstimated delivery: 03/01/2027')
  assert.equal(durumBildirimi({ firma: 'A', no: '1', cikis: 'X', varis: 'Y', durum: 'yuklendi' }), 'A · 1\nX → Y\nDurum: Yüklendi')
})
