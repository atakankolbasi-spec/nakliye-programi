import { describe, expect, it } from 'vitest'
import { seferKar, seferSatis } from '../alan/hesap'
import { bosSefer, bosYuk, kayittanSefer, noSayisi, noYaz, olcuYaz, sayiOku, sayiYaz, seferDogrula, seferTemizle, seferToplami, cmrNoYaz, ladelistNo } from './kural'
import type { SeferGirdi, YukGirdi } from './tipler'

const BUGUN = '2026-12-28'
const yuk = (ek: Partial<YukGirdi> = {}): YukGirdi => ({ ...bosYuk(BUGUN), musteriId: 'm1', yuklemeYeri: 'Ankara', teslimYeri: 'Rotterdam', teslimTarihi: '2027-01-04', navlun: 2650, ...ek })
const sefer = (ek: Partial<SeferGirdi> = {}): SeferGirdi => ({ ...bosSefer(BUGUN), cekiciId: 'c1', surucuId: 's1', yukler: [yuk()], ...ek })

describe('sefer doğrulama', () => {
  it('tam doldurulmuş sefer geçerlidir', () => {
    expect(seferDogrula(sefer())).toEqual({})
    expect(seferDogrula(sefer({ aracKaynak: 'tedarikci', cekiciId: '', surucuId: '', tedarikciId: 't1', tedPlaka: '35ozy35', alisNavlunu: 1000 }))).toEqual({})
  })
  it('boş form: çekici, sürücü ve yükün zorunlu alanları eksik', () => {
    expect(seferDogrula(bosSefer(BUGUN))).toEqual({ cekiciId: 'zorunlu', surucuId: 'zorunlu', 'yuk.0.musteriId': 'zorunlu', 'yuk.0.yuklemeYeri': 'zorunlu', 'yuk.0.teslimYeri': 'zorunlu' })
  })
  it('tedarikçi aracında tedarikçi ve plaka zorunlu; çekici ve sürücü aranmaz', () => {
    expect(seferDogrula(sefer({ aracKaynak: 'tedarikci', cekiciId: '', surucuId: '' }))).toEqual({ tedarikciId: 'zorunlu', tedPlaka: 'zorunlu' })
  })
  it('yüksüz ya da 40 yükten fazla sefer olmaz', () => {
    expect(seferDogrula(sefer({ yukler: [] })).yukler).toBe('yukYok')
    expect(seferDogrula(sefer({ yukler: Array.from({ length: 41 }, () => yuk()) })).yukler).toBe('cokYuk')
    expect(seferDogrula(sefer({ yukler: Array.from({ length: 40 }, () => yuk()) }))).toEqual({})
  })
  it('teslim tarihi yüklemeden önce olamaz; bozuk tarih reddedilir', () => {
    expect(seferDogrula(sefer({ yukler: [yuk({ teslimTarihi: '2026-12-27' })] }))).toEqual({ 'yuk.0.teslimTarihi': 'teslimOnce' })
    expect(seferDogrula(sefer({ yukler: [yuk({ yuklemeTarihi: '2026-02-30' })] }))['yuk.0.yuklemeTarihi']).toBe('tarih')
    expect(seferDogrula(sefer({ yukler: [yuk({ teslimTarihi: '' })] }))['yuk.0.teslimTarihi']).toBe('tarih')
    expect(seferDogrula(sefer({ yukler: [yuk({ teslimTarihi: BUGUN })] }))).toEqual({})
  })
  it('sayılar: eksi, sayı olmayan ve sınırı aşan değerler reddedilir', () => {
    const h = seferDogrula(sefer({
      kur: 0, km: -1, masraf: { yakit: -1, yol: Number.NaN, surucu: 0, diger: 2e9 },
      yukler: [yuk({ navlun: -5, vadeGun: 400, palet: 1.5, kg: 100_001, m3: 501, ldm: 31 })],
    }))
    expect(h).toEqual({
      km: 'sayi', 'masraf.yakit': 'sayi', 'masraf.yol': 'sayi', 'masraf.diger': 'sayi',
      'yuk.0.navlun': 'sayi', 'yuk.0.vadeGun': 'sayi', 'yuk.0.kg': 'sayi', 'yuk.0.m3': 'sayi', 'yuk.0.ldm': 'sayi',
    })
    expect(seferDogrula(sefer({ paraBirimi: 'EUR', kur: 0 })).kur).toBe('kur')
    expect(seferDogrula(sefer({ paraBirimi: 'EUR', kur: Number.NaN })).kur).toBe('kur')
    expect(seferDogrula(sefer({ yukler: [yuk({ palet: 201 })] }))['yuk.0.palet']).toBe('sayi')
  })
  it('sayı olmayan değer sessizce sıfır sayılmaz; her alanda hata verir', () => {
    const nan = Number.NaN
    expect(seferDogrula(sefer({ km: nan, yukler: [yuk({ navlun: nan, vadeGun: nan, palet: nan, kg: nan, m3: nan, ldm: nan })] }))).toEqual({
      km: 'sayi', 'yuk.0.navlun': 'sayi', 'yuk.0.vadeGun': 'sayi', 'yuk.0.palet': 'sayi', 'yuk.0.kg': 'sayi', 'yuk.0.m3': 'sayi', 'yuk.0.ldm': 'sayi',
    })
    expect(seferDogrula(sefer({ aracKaynak: 'tedarikci', tedarikciId: 't1', tedPlaka: '35 OZY 35', alisNavlunu: nan })).alisNavlunu).toBe('sayi')
    expect(seferToplami(sefer({ yukler: [yuk({ navlun: nan }), yuk({ navlun: 100 })] })).navlun).toBe(100)
  })
  it('hatalar hangi yükte ise o yükün numarasıyla bildirilir', () => {
    expect(seferDogrula(sefer({ yukler: [yuk(), yuk({ musteriId: '', teslimYeri: 'K' })] }))).toEqual({ 'yuk.1.musteriId': 'zorunlu', 'yuk.1.teslimYeri': 'zorunlu' })
  })
  it('çok uzun metinler reddedilir', () => {
    const uzun = 'x'.repeat(121)
    expect(seferDogrula(sefer({ not: 'n'.repeat(1001), yukler: [yuk({ yuklemeYeri: 'y'.repeat(81), gonderici: uzun, alici: uzun, malCinsi: uzun })] }))).toEqual({
      not: 'uzun', 'yuk.0.yuklemeYeri': 'uzun', 'yuk.0.gonderici': 'uzun', 'yuk.0.alici': 'uzun', 'yuk.0.malCinsi': 'uzun',
    })
  })
})

describe('sefer temizleme', () => {
  it('boşlukları kırpar, plakayı düzeltir, TL seferde kuru 1 yapar', () => {
    const t = seferTemizle(sefer({ kur: 36, not: '  not  ', yukler: [yuk({ yuklemeYeri: '  Ankara   Sincan ', gonderici: ' Ege  Tekstil ' })] }))
    expect(t.kur).toBe(1)
    expect(t.not).toBe('not')
    expect(t.yukler[0]).toMatchObject({ yuklemeYeri: 'Ankara Sincan', gonderici: 'Ege Tekstil' })
    expect(seferTemizle(sefer({ paraBirimi: 'EUR', kur: 36.5 })).kur).toBe(36.5)
  })
  it('öz mal seferde tedarikçi alanları, tedarikçi seferinde araç alanları boşalır', () => {
    const karisik = { cekiciId: 'c1', dorseId: 'd1', surucuId: 's1', tedarikciId: 't1', tedPlaka: '35ozy35', tedSurucu: ' Hasan  Çelik ', alisNavlunu: 500 }
    expect(seferTemizle(sefer(karisik))).toMatchObject({ cekiciId: 'c1', dorseId: 'd1', surucuId: 's1', tedarikciId: '', tedPlaka: '', tedSurucu: '', alisNavlunu: 0 })
    expect(seferTemizle(sefer({ ...karisik, aracKaynak: 'tedarikci' }))).toMatchObject({ cekiciId: '', dorseId: '', surucuId: '', tedarikciId: 't1', tedPlaka: '35 OZY 35', tedSurucu: 'Hasan Çelik', alisNavlunu: 500 })
  })
  it('kayıtlı yükün kimliği korunur, yeni yüke kimlik uydurulmaz', () => {
    const t = seferTemizle(sefer({ yukler: [yuk({ id: 'y1' }), yuk()] }))
    expect(t.yukler[0].id).toBe('y1')
    expect('id' in t.yukler[1]).toBe(false)
  })
  it('kuruştan küçük kesirler yuvarlanır', () => {
    const t = seferTemizle(sefer({ masraf: { yakit: 10.005, yol: 0.1 + 0.2, surucu: 0, diger: 0 }, yukler: [yuk({ navlun: 99.999, ldm: 5.604 })] }))
    expect(t.masraf).toMatchObject({ yakit: 10.01, yol: 0.3 })
    expect(t.yukler[0]).toMatchObject({ navlun: 100, ldm: 5.6 })
  })
})

describe('sefer toplamları', () => {
  const ornek = sefer({
    paraBirimi: 'EUR', kur: 36, masraf: { yakit: 900, yol: 350, surucu: 400, diger: 0 },
    yukler: [yuk({ navlun: 2650, palet: 14, kg: 9000, m3: 16.8, ldm: 5.6 }), yuk({ musteriId: 'm2', navlun: 2200, palet: 10, kg: 7000, m3: 12, ldm: 4 })],
  })
  it('onaylanan örnekteki sefer: 24 palet, 16.000 kg, 28,80 m³, 9,60 LDM', () => {
    expect(seferToplami(ornek)).toEqual({ navlun: 4850, masraf: 1650, kar: 3200, palet: 24, kg: 16000, m3: 28.8, ldm: 9.6, musteri: 2 })
  })
  it('tedarikçi aracında alış navlunu gidere eklenir; öz malda sayılmaz', () => {
    expect(seferToplami({ ...ornek, aracKaynak: 'tedarikci', alisNavlunu: 3000 })).toMatchObject({ masraf: 4650, kar: 200 })
    expect(seferToplami({ ...ornek, alisNavlunu: 3000 })).toMatchObject({ masraf: 1650, kar: 3200 })
  })
  it('aynı müşterinin iki yükü tek müşteri sayılır; müşterisi seçilmemiş yük sayılmaz', () => {
    expect(seferToplami(sefer({ yukler: [yuk(), yuk(), yuk({ musteriId: '' })] })).musteri).toBe(1)
  })
  it('zarar eden seferde kâr eksi çıkar', () => {
    expect(seferToplami(sefer({ masraf: { yakit: 3000, yol: 0, surucu: 0, diger: 0 } })).kar).toBe(-350)
  })
})

describe('sefer numarası ve ortak biçim', () => {
  it('numara yazılır ve okunur', () => {
    expect(noYaz(1001)).toBe('SF-1001')
    expect(noSayisi('SF-1050')).toBe(1050)
    expect(noSayisi('S-2412')).toBe(2412)
    expect(noSayisi('numarasız')).toBe(0)
  })
  it('kayıt, pano ve liste hesaplarının biçimine çevrilir; toplamlar aynı kalır', () => {
    const g = sefer({ paraBirimi: 'EUR', kur: 36, km: 3100, dorseId: 'd1', masraf: { yakit: 900, yol: 0, surucu: 400, diger: 0 }, yukler: [yuk({ id: 'y1', palet: 14 })] })
    const s = kayittanSefer({ ...g, id: 'x', no: 'SF-1001', silindi: false, yukler: [{ ...g.yukler[0], id: 'y1', cmrNo: 'CMR-0001', bosaltma: null }] })
    expect(s).toMatchObject({ id: 'x', no: 'SF-1001', km: 3100, arac: { kaynak: 'ozmal', cekiciId: 'c1', dorseId: 'd1', surucuId: 's1' } })
    expect(s.masraflar).toEqual([{ tur: 'yakit', tutar: 900 }, { tur: 'surucu', tutar: 400 }])
    expect(s.yukler[0]).toMatchObject({ id: 'y1', musteriId: 'm1', palet: 14 })
    expect([seferSatis(s), seferKar(s)]).toEqual([seferToplami(g).navlun, seferToplami(g).kar])
    const t = kayittanSefer({ ...g, aracKaynak: 'tedarikci', tedarikciId: 't1', tedPlaka: '35 OZY 35', tedSurucu: 'Hasan Çelik', alisNavlunu: 1000, km: null, id: 'x', no: 'SF-1', silindi: false, yukler: [{ ...g.yukler[0], id: 'y1', cmrNo: 'CMR-0001', bosaltma: null }] })
    expect(t.arac).toEqual({ kaynak: 'tedarikci', tedarikciId: 't1', plaka: '35 OZY 35', surucuAdi: 'Hasan Çelik', alisNavlunu: 1000 })
    expect('km' in t).toBe(false)
  })
})

describe('formdaki sayılar', () => {
  it('Türkçe yazılan sayıları okur', () => {
    expect([sayiOku('2650'), sayiOku('2.650'), sayiOku('5,6'), sayiOku('1.250,50'), sayiOku('16.8'), sayiOku(' 9 000 '), sayiOku('1.250.000'), sayiOku('0,5')]).toEqual([2650, 2650, 5.6, 1250.5, 16.8, 9000, 1250000, 0.5])
  })
  it('kur ve küçük ölçülerde tek nokta ondalıktır; tutarlarda binlik ayracıdır', () => {
    expect([sayiOku('36.525'), sayiOku('0.500'), sayiOku('2.650')]).toEqual([36525, 500, 2650])
    expect([sayiOku('36.525', true), sayiOku('0.500', true), sayiOku('5.6', true), sayiOku('36,525', true), sayiOku('1.250,50', true), sayiOku('13', true)]).toEqual([36.525, 0.5, 5.6, 36.525, 1250.5, 13])
    expect(sayiOku('1.250.000', true)).toBe(1250000)
    expect(sayiOku('1.2.3', true)).toBeNaN()
  })
  it('kur dört haneye yuvarlanır; sıfıra yuvarlanan kur reddedilir', () => {
    expect(seferTemizle(sefer({ paraBirimi: 'EUR', kur: 36.52549 })).kur).toBe(36.5255)
    expect(seferDogrula(sefer({ paraBirimi: 'EUR', kur: 0.00004 })).kur).toBe('kur')
  })
  it('belge numaraları: CMR sırası dört haneli yazılır, Ladelist sefer numarasını taşır', () => {
    expect([cmrNoYaz(1), cmrNoYaz(47), cmrNoYaz(12345)]).toEqual(['CMR-0001', 'CMR-0047', 'CMR-12345'])
    expect([ladelistNo('SF-1001'), ladelistNo('S-2412')]).toEqual(['LL-1001', 'LL-2412'])
  })
  it('adresler ve ambalaj kırpılır; sınırı aşan reddedilir', () => {
    const t = seferTemizle(sefer({ yukler: [yuk({ gondericiAdres: '  OSB  12. Cad. ', aliciAdres: ' Havenstraat 5 ', ambalaj: ' Palet ' })] })).yukler[0]
    expect([t.gondericiAdres, t.aliciAdres, t.ambalaj]).toEqual(['OSB 12. Cad.', 'Havenstraat 5', 'Palet'])
    expect(seferDogrula(sefer({ yukler: [yuk({ gondericiAdres: 'a'.repeat(200), aliciAdres: 'a'.repeat(200), ambalaj: 'a'.repeat(40) })] }))).toEqual({})
    expect(seferDogrula(sefer({ yukler: [yuk({ gondericiAdres: 'a'.repeat(201), aliciAdres: 'a'.repeat(201), ambalaj: 'a'.repeat(41) })] })))
      .toEqual({ 'yuk.0.gondericiAdres': 'uzun', 'yuk.0.aliciAdres': 'uzun', 'yuk.0.ambalaj': 'uzun' })
  })
  it('boş alan sıfırdır; sayı olmayan metin geçersizdir', () => {
    expect(sayiOku('')).toBe(0)
    expect(sayiOku('   ')).toBe(0)
    for (const m of ['abc', '-5', '1,2,3', '12,', '1.2.3', '€ 100', '1e5', ',5']) expect(sayiOku(m), m).toBeNaN()
  })
  it('sayıyı forma ve ekrana yazar', () => {
    expect([sayiYaz(0), sayiYaz(null), sayiYaz(5.6), sayiYaz(2650), sayiYaz(Number.NaN)]).toEqual(['', '', '5,6', '2650', ''])
    expect([olcuYaz(9000), olcuYaz(5.6, 2), olcuYaz(28.8, 2)]).toEqual(['9.000', '5,60', '28,80'])
    expect(sayiOku(sayiYaz(1250.5))).toBe(1250.5)
  })
})
