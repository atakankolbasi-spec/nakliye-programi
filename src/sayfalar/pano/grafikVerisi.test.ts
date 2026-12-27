import { describe, expect, it } from 'vitest'
import type { Cari, Sefer, Yuk } from '../../alan/tipler'
import { aylikGelirGider, enCokMusteriler, enYogunGuzergahlar, giderDagilimi, guzergah } from './grafikVerisi'

const yuk = (musteriId: string, navlun: number, tarih = '2026-03-10', nereden = 'İzmir', nereye = 'Ankara'): Yuk => ({
  id: 'y', musteriId, yuklemeYeri: nereden, yuklemeTarihi: tarih, teslimYeri: nereye, teslimTarihi: tarih, navlun, vadeGun: 30,
})
const sefer = (p: Partial<Sefer>): Sefer => ({
  id: 's', no: 'S-1', tur: 'yurtici', durum: 'kapandi', paraBirimi: 'TRY', kur: 1,
  yukler: [yuk('a', 1000)], masraflar: [], arac: { kaynak: 'ozmal', cekiciId: 'c', surucuId: 'd' }, ...p,
})
const cariler: Cari[] = [{ id: 'a', ad: 'A Ltd', tur: 'musteri' }, { id: 'b', ad: 'B Ltd', tur: 'musteri' }]

describe('grafik verisi', () => {
  it('boş girdi', () => {
    expect(aylikGelirGider([], 2026)).toHaveLength(12)
    expect(aylikGelirGider([], 2026).every((a) => a.gelir === 0 && a.gider === 0)).toBe(true)
    expect(enYogunGuzergahlar([], 5)).toEqual([])
    expect(giderDagilimi([])).toEqual([])
    expect(enCokMusteriler([], cariler, 5)).toEqual([])
  })
  it('aylık gelir-gider: doğru aya, TL olarak, yalnız o yıl', () => {
    const a = aylikGelirGider(
      [
        sefer({ paraBirimi: 'EUR', kur: 36, yukler: [yuk('a', 100)], masraflar: [{ tur: 'yakit', tutar: 50 }] }),
        sefer({ yukler: [yuk('a', 500, '2025-03-10')] }),
        sefer({ durum: 'planlandi', yukler: [yuk('a', 999)] }),
        sefer({ durum: 'iptal', yukler: [yuk('a', 999)] }),
      ],
      2026,
    )
    expect(a[2]).toEqual({ ay: 3, gelir: 3600, gider: 1800 })
    expect(a.reduce((t, x) => t + x.gelir, 0)).toBe(3600)
  })
  it('güzergâh: parsiyelde ilk yükleme → son teslim', () => {
    expect(guzergah(sefer({ yukler: [yuk('a', 1, '2026-03-10', 'İzmir', 'Ankara'), yuk('b', 1, '2026-03-10', 'Manisa', 'Kırıkkale')] }))).toBe('İzmir → Kırıkkale')
    expect(guzergah(sefer({ yukler: [] }))).toBe('—')
  })
  it('en yoğun güzergâhlar adede göre sıralanır ve n ile sınırlanır', () => {
    const s = [sefer({}), sefer({}), sefer({ yukler: [yuk('a', 1, '2026-03-10', 'Bursa', 'Trabzon')] })]
    expect(enYogunGuzergahlar(s, 1)).toEqual([{ ad: 'İzmir → Ankara', adet: 2 }])
  })
  it('gider dağılımı yüzdeleri 100 eder, tedarikçi navlunu ayrı kalemdir', () => {
    const g = giderDagilimi([
      sefer({ masraflar: [{ tur: 'yakit', tutar: 600 }, { tur: 'yol', tutar: 100 }] }),
      sefer({ arac: { kaynak: 'tedarikci', tedarikciId: 't', plaka: 'x', surucuAdi: 'y', alisNavlunu: 300 } }),
    ])
    expect(g.map((x) => x.tur)).toEqual(['yakit', 'tedarikci', 'yol'])
    expect(g.reduce((t, x) => t + x.yuzde, 0)).toBeCloseTo(100)
    expect(g[0].yuzde).toBeCloseTo(60)
  })
  it('müşteri geliri yük bazında dağılır; bilinmeyen müşteri çökmez', () => {
    const m = enCokMusteriler([sefer({ yukler: [yuk('a', 100), yuk('b', 300), yuk('yok', 50)] }), sefer({ yukler: [yuk('a', 250)] })], cariler, 5)
    expect(m).toEqual([{ ad: 'A Ltd', gelir: 350 }, { ad: 'B Ltd', gelir: 300 }, { ad: '—', gelir: 50 }])
  })
})
