import { describe, expect, it } from 'vitest'
import type { Sefer, Yuk } from './tipler'
import { panoOzeti, paraYaz, seferGider, seferKar, seferSatis, tlKarsiligi, yuklemeTarihi } from './hesap'

const yuk = (navlun: number, yuklemeTarihi = '2026-12-10', id = 'y'): Yuk => ({
  id, musteriId: 'm1', yuklemeYeri: 'İstanbul', yuklemeTarihi, teslimYeri: 'Ankara', teslimTarihi: yuklemeTarihi, navlun, vadeGun: 30,
})
const sefer = (p: Partial<Sefer>): Sefer => ({
  id: 's', no: 'S-1', tur: 'yurtici', durum: 'yolda', paraBirimi: 'TRY', kur: 1,
  yukler: [yuk(1000)], masraflar: [], arac: { kaynak: 'ozmal', cekiciId: 'c1', surucuId: 'd1' }, ...p,
})
const aralik = { bas: '2026-12-01', bit: '2026-12-31' }

describe('sefer hesabı', () => {
  it('komple EUR sefer: kâr ve TL karşılığı', () => {
    const s = sefer({ paraBirimi: 'EUR', kur: 36, yukler: [yuk(3400)], masraflar: [{ tur: 'yakit', tutar: 2250 }] })
    expect(seferKar(s)).toBe(1150)
    expect(tlKarsiligi(1150, s)).toBe(41400)
  })
  it('parsiyel: satış yüklerin toplamıdır', () => {
    const s = sefer({ yukler: [yuk(12000), yuk(15500), yuk(14000)], masraflar: [{ tur: 'yakit', tutar: 31750 }] })
    expect(seferSatis(s)).toBe(41500)
    expect(seferKar(s)).toBe(9750)
  })
  it('tedarikçi: alış navlunu giderdir', () => {
    const s = sefer({
      yukler: [yuk(27500)], masraflar: [{ tur: 'diger', tutar: 2300 }],
      arac: { kaynak: 'tedarikci', tedarikciId: 't1', plaka: '01 AA 01', surucuAdi: 'X', alisNavlunu: 20000 },
    })
    expect(seferGider(s)).toBe(22300)
    expect(seferKar(s)).toBe(5200)
  })
  it('yükleme tarihi en erken yükün tarihidir', () => {
    expect(yuklemeTarihi(sefer({ yukler: [yuk(1, '2026-12-12'), yuk(1, '2026-12-03')] }))).toBe('2026-12-03')
    expect(yuklemeTarihi(sefer({ yukler: [] }))).toBe('')
  })
  it('kur geçersizse TL karşılığı yoktur', () => {
    expect(tlKarsiligi(100, sefer({ paraBirimi: 'USD', kur: 0 }))).toBeNull()
    expect(tlKarsiligi(100, sefer({ paraBirimi: 'USD', kur: NaN }))).toBeNull()
    expect(tlKarsiligi(100, sefer({ paraBirimi: 'USD', kur: -3 }))).toBeNull()
  })
})

describe('pano özeti', () => {
  it('boş liste sıfır ve null döndürür', () => {
    expect(panoOzeti([], aralik)).toEqual({ gelir: 0, gider: 0, kar: 0, karOrani: null, km: 0, kmBasinaGelir: null, seferSayisi: 0 })
  })
  it('planlandı ve iptal seferler sayılmaz', () => {
    const o = panoOzeti([sefer({ durum: 'planlandi' }), sefer({ durum: 'iptal' }), sefer({ durum: 'kapandi' })], aralik)
    expect(o.seferSayisi).toBe(1)
    expect(o.gelir).toBe(1000)
  })
  it('dönem uçları dahildir, dışı sayılmaz', () => {
    const o = panoOzeti(
      [
        sefer({ yukler: [yuk(1, '2026-11-30')] }), sefer({ yukler: [yuk(10, '2026-12-01')] }),
        sefer({ yukler: [yuk(100, '2026-12-31')] }), sefer({ yukler: [yuk(1000, '2027-01-01')] }),
      ],
      aralik,
    )
    expect(o.gelir).toBe(110)
    expect(o.seferSayisi).toBe(2)
  })
  it('döviz kur ile TL’ye çevrilir; kuru 0 olan sefer toplam dışıdır', () => {
    const o = panoOzeti(
      [
        sefer({ paraBirimi: 'EUR', kur: 36, yukler: [yuk(3400)], masraflar: [{ tur: 'yakit', tutar: 2250 }] }),
        sefer({ paraBirimi: 'USD', kur: 0, yukler: [yuk(999)] }),
      ],
      aralik,
    )
    expect(o).toMatchObject({ gelir: 122400, gider: 81000, kar: 41400, seferSayisi: 1 })
    expect(o.karOrani).toBeCloseTo(41400 / 122400)
  })
  it('km başına gelir yalnız km’li seferlerden hesaplanır', () => {
    const o = panoOzeti([sefer({ km: 500, yukler: [yuk(10000)] }), sefer({ yukler: [yuk(7000)] })], aralik)
    expect(o.gelir).toBe(17000)
    expect(o.km).toBe(500)
    expect(o.kmBasinaGelir).toBe(20)
  })
})

describe('para yazımı', () => {
  it('Türkçe binlik ayırıcı ve simge', () => {
    expect(paraYaz(18400, 'TRY')).toBe('₺ 18.400')
    expect(paraYaz(1150, 'EUR')).toBe('€ 1.150')
    expect(paraYaz(1900, 'USD')).toBe('$ 1.900')
    expect(paraYaz(1284500, 'TRY')).toBe('₺ 1.284.500')
  })
  it('kuruş yalnız tam sayı değilse yazılır', () => {
    expect(paraYaz(38.4, 'TRY')).toBe('₺ 38,40')
    expect(paraYaz(0, 'TRY')).toBe('₺ 0')
  })
  it('eksi ve geçersiz değer', () => {
    expect(paraYaz(-2500, 'TRY')).toBe('−₺ 2.500')
    expect(paraYaz(NaN, 'TRY')).toBe('₺ 0')
  })
})
