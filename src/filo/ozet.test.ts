import { describe, expect, it } from 'vitest'
import type { Sefer, SeferDurumu } from '../alan/tipler'
import { demoKaynak } from '../veri/demo'
import { DEMO_BUGUN } from '../veri/demoVeri'
import { demoAraclar, demoSuruculer } from './demoFilo'
import { filoOzeti } from './ozet'

const sefer = (no: string, durum: SeferDurumu, tarih: string, arac: Sefer['arac'], yer: [string, string] = ['İstanbul', 'Ankara']): Sefer => ({
  id: no, no, tur: 'yurtici', durum, paraBirimi: 'TRY', kur: 1, masraflar: [], arac,
  yukler: [{ id: `${no}-1`, musteriId: 'm', yuklemeYeri: yer[0], yuklemeTarihi: tarih, teslimYeri: yer[1], teslimTarihi: tarih, navlun: 1000, vadeGun: 30 }],
})
const oz = (n: number, dorse = true): Sefer['arac'] => ({ kaynak: 'ozmal', cekiciId: `c${n}`, ...(dorse ? { dorseId: `d${n}` } : {}), surucuId: `s${n}` })

describe('filoOzeti', () => {
  it('yüklenmiş ve yoldaki seferin aracı ile sürücüsü seferdedir', () => {
    const o = filoOzeti([sefer('S-1', 'yolda', '2026-12-20', oz(1)), sefer('S-2', 'yuklendi', '2026-12-21', oz(2, false), ['Bursa', 'İzmir'])], '2026-12-26')
    expect(o.arac.get('c1')?.acik).toEqual({ no: 'S-1', guzergah: 'İstanbul → Ankara' })
    expect(o.arac.get('d1')?.acik?.no).toBe('S-1')
    expect(o.surucu.get('s1')?.acik?.no).toBe('S-1')
    expect(o.arac.get('c2')?.acik).toEqual({ no: 'S-2', guzergah: 'Bursa → İzmir' })
    expect(o.arac.has('d2')).toBe(false)
    expect(o.acikSefer).toBe(2)
  })
  it('planlanan sefere atanan araç da meşguldür', () => {
    const o = filoOzeti([sefer('S-1', 'planlandi', '2026-12-28', oz(1))], '2026-12-26')
    expect(o.arac.get('c1')?.acik?.no).toBe('S-1')
    expect(o.surucu.get('s1')?.acik?.no).toBe('S-1')
    expect(o.acikSefer).toBe(1)
  })
  it('teslim edilen, kapanan ve iptal seferler aracı meşgul etmez', () => {
    const durumlar: SeferDurumu[] = ['teslim_edildi', 'fatura_bekliyor', 'kapandi', 'iptal']
    const o = filoOzeti(durumlar.map((d, i) => sefer(`S-${i}`, d, '2026-12-10', oz(i))), '2026-12-26')
    expect([...o.arac.values()].some((a) => a.acik)).toBe(false)
    expect(o.acikSefer).toBe(0)
  })
  it('aylık adet: bu ay yüklenenler sayılır; planlanan, iptal ve başka aylar sayılmaz', () => {
    const o = filoOzeti([
      sefer('S-1', 'kapandi', '2026-12-02', oz(1)), sefer('S-2', 'yolda', '2026-12-24', oz(1)), sefer('S-3', 'planlandi', '2026-12-28', oz(1)),
      sefer('S-4', 'iptal', '2026-12-05', oz(1)), sefer('S-5', 'kapandi', '2026-11-30', oz(1)),
    ], '2026-12-26')
    expect(o.arac.get('c1')?.aySefer).toBe(2)
    expect(o.surucu.get('s1')?.aySefer).toBe(2)
  })
  it('tedarikçi aracıyla yapılan sefer filoyu etkilemez', () => {
    const o = filoOzeti([sefer('S-1', 'yolda', '2026-12-20', { kaynak: 'tedarikci', tedarikciId: 't', plaka: '01 TDR 01', surucuAdi: 'X', alisNavlunu: 1 })], '2026-12-26')
    expect(o.arac.size + o.surucu.size + o.acikSefer).toBe(0)
  })
  it('birden çok açık seferde yola çıkmış olan (en son yüklenen) görünür; yoksa en yakın planlanan', () => {
    const o = filoOzeti([
      sefer('S-9', 'yolda', '2026-12-25', oz(1)), sefer('S-8', 'yolda', '2026-12-20', oz(1)), sefer('S-7', 'planlandi', '2026-12-30', oz(1)),
      sefer('S-6', 'planlandi', '2026-12-19', oz(1)), sefer('S-5', 'planlandi', '2027-01-05', oz(2)), sefer('S-4', 'planlandi', '2026-12-29', oz(2)),
    ], '2026-12-26')
    expect(o.arac.get('c1')?.acik?.no).toBe('S-9')
    expect(o.arac.get('c2')?.acik?.no).toBe('S-4')
  })
  it('örnek veride: 3 çekici, 3 dorse ve 3 sürücü seferde; kayıtlı araç ve sürücülerle eşleşir', async () => {
    const { satirlar } = await demoKaynak().seferler({ sayfaBoyu: 0 })
    const o = filoOzeti(satirlar, DEMO_BUGUN)
    const seferde = (idler: string[], m: typeof o.arac) => idler.filter((id) => m.get(id)?.acik)
    expect(seferde(demoAraclar.map((a) => a.id), o.arac).sort()).toEqual(['c0', 'c1', 'c2', 'd0', 'd1', 'd2'])
    expect(seferde(demoSuruculer.map((s) => s.id), o.surucu)).toEqual(['s0', 's1', 's2'])
    expect(o.acikSefer).toBe(3)
    expect(demoAraclar).toHaveLength(24)
    expect(demoAraclar.filter((a) => a.durum === 'bakimda')).toHaveLength(4)
    expect(demoAraclar.every((a) => a.marka && a.model && a.modelYili)).toBe(true)
    expect(demoSuruculer.every((s) => /^\d{11}$/.test(s.tcNo))).toBe(true)
  })
})
