import { describe, expect, it } from 'vitest'
import { seferBelgesi } from './belge'
import { bosSefer, bosYuk } from './kural'
import type { SeferKaydi, YukKaydi } from './tipler'

const adlar = { cari: (id: string) => `Cari ${id}`, plaka: (id: string) => `Plaka ${id}`, surucu: (id: string) => `Sürücü ${id}` }
const yuk = (ek: Partial<YukKaydi>): YukKaydi => ({ ...bosYuk('2026-12-28'), id: 'y', cmrNo: 'CMR-0001', bosaltma: null, musteriId: 'm1', yuklemeYeri: 'Ankara', teslimYeri: 'Rotterdam', ...ek })
const sefer = (ek: Partial<SeferKaydi>): SeferKaydi => ({ ...bosSefer('2026-12-28'), id: 's', no: 'SF-1001', silindi: false, cekiciId: 'c1', surucuId: 's1', yukler: [yuk({})], ...ek })

describe('sefer belgesi', () => {
  it('öz mal araçta plaka ve sürücü adları yazılır; dorse yoksa boş kalır', () => {
    const b = seferBelgesi(sefer({ dorseId: 'd1' }), adlar, 'Palet')
    expect([b.ladelistNo, b.cekici, b.dorse, b.surucu, b.altTasiyici, b.tarih]).toEqual(['LL-1001', 'Plaka c1', 'Plaka d1', 'Sürücü s1', '', '2026-12-28'])
    expect(seferBelgesi(sefer({}), adlar, 'Palet').dorse).toBe('')
  })
  it('tedarikçi aracında yazılan plaka ve sürücü kullanılır; tedarikçi alt taşıyıcıdır', () => {
    const b = seferBelgesi(sefer({ aracKaynak: 'tedarikci', cekiciId: '', surucuId: '', tedarikciId: 't1', tedPlaka: '35 OZY 35', tedSurucu: 'Hasan Çelik' }), adlar, 'Palet')
    expect([b.cekici, b.dorse, b.surucu, b.altTasiyici]).toEqual(['35 OZY 35', '', 'Hasan Çelik', 'Cari t1'])
  })
  it('güzergâh ilk yükün yüklemesinden son yükün teslimine gider; toplamlar yüklerden hesaplanır', () => {
    const b = seferBelgesi(sefer({ yukler: [yuk({ id: 'a', palet: 14, kg: 9000, navlun: 2650 }), yuk({ id: 'b', yuklemeYeri: 'Eskişehir', teslimYeri: 'Antwerp', palet: 10, kg: 7000, navlun: 2200 })] }), adlar, 'Palet')
    expect(b.guzergah).toBe('Ankara → Antwerp')
    expect([b.toplam.palet, b.toplam.kg, b.toplam.navlun]).toEqual([24, 16000, 4850])
    expect(b.yukler.map((y) => y.sira)).toEqual([1, 2])
  })
  it('gönderici yazılmadıysa müşteri adı, ambalaj yazılmadıysa paletli yükte "Palet" kullanılır', () => {
    const b = seferBelgesi(sefer({ yukler: [yuk({ id: 'a', palet: 14 }), yuk({ id: 'b', gonderici: 'Ege Tekstil A.Ş.', ambalaj: 'Koli', palet: 3 }), yuk({ id: 'c' })] }), adlar, 'Palet')
    expect(b.yukler.map((y) => [y.gonderici, y.ambalaj])).toEqual([['Cari m1', 'Palet'], ['Ege Tekstil A.Ş.', 'Koli'], ['Cari m1', '']])
  })
})
