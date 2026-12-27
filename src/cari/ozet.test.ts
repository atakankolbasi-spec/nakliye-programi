import { describe, expect, it } from 'vitest'
import type { Sefer } from '../alan/tipler'
import { cariOzeti } from './ozet'

const sefer = (id: string, tarih: string, ek: Partial<Sefer> = {}, yukler: [string, number][] = [['m1', 1000]]): Sefer => ({
  id, no: id, tur: 'yurtici', durum: 'teslim_edildi', paraBirimi: 'TRY', kur: 1, masraflar: [],
  yukler: yukler.map(([musteriId, navlun], i) => ({ id: `${id}-${i}`, musteriId, yuklemeYeri: 'Bursa', yuklemeTarihi: tarih, teslimYeri: 'İzmir', teslimTarihi: tarih, navlun, vadeGun: 30 })),
  arac: { kaynak: 'ozmal', cekiciId: 'c1', surucuId: 's1' },
  ...ek,
})

describe('cari özeti', () => {
  const bugun = '2026-12-26'
  it('yıl içindeki sefer adedi ve ciro, cari başına', () => {
    const o = cariOzeti([
      sefer('s1', '2026-12-03'),
      sefer('s2', '2026-03-10', {}, [['m1', 500], ['m2', 700], ['m1', 250]]),
      sefer('s3', '2025-12-30'),
    ], bugun)
    expect(o.cari.get('m1')).toEqual({ sefer: 2, ciro: 1750 })
    expect(o.cari.get('m2')).toEqual({ sefer: 1, ciro: 700 })
    expect(o.yilCiro).toBe(2450)
  })
  it('döviz TL karşılığına çevrilir; iptal ve planlanan sefer sayılmaz', () => {
    const o = cariOzeti([
      sefer('s1', '2026-11-01', { paraBirimi: 'EUR', kur: 40 }),
      sefer('s2', '2026-11-02', { durum: 'iptal' }),
      sefer('s3', '2026-11-03', { durum: 'planlandi' }),
    ], bugun)
    expect(o.cari.get('m1')).toEqual({ sefer: 1, ciro: 40000 })
  })
  it('tedarikçinin sefer adedi sayılır, cirosu olmaz', () => {
    const o = cariOzeti([sefer('s1', '2026-12-05', { arac: { kaynak: 'tedarikci', tedarikciId: 't1', plaka: '35 AB 1', surucuAdi: 'x', alisNavlunu: 800 } })], bugun)
    expect(o.cari.get('t1')).toEqual({ sefer: 1, ciro: 0 })
  })
  it('bu ay çalışılan cariler ve sefer adedi', () => {
    const o = cariOzeti([sefer('s1', '2026-12-03'), sefer('s2', '2026-12-20', {}, [['m2', 10]]), sefer('s3', '2026-11-30', {}, [['m3', 10]])], bugun)
    expect(o.buAyCari).toBe(2)
    expect(o.buAySefer).toBe(2)
  })
  it('sefer yoksa her şey sıfır', () => {
    expect(cariOzeti([], bugun)).toMatchObject({ yilCiro: 0, buAyCari: 0, buAySefer: 0 })
  })
})
