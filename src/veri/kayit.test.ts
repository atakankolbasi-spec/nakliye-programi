import { describe, expect, it } from 'vitest'
import { bellekCariler } from '../cari/bellek'
import { demoCariler } from '../cari/demoCariler'
import { bellekAraclar, bellekSuruculer } from '../filo/bellek'
import { demoAraclar, demoSuruculer } from '../filo/demoFilo'
import { bellekSeferler, seferdenKayit } from '../sefer/bellek'
import { bosSefer, bosYuk } from '../sefer/kural'
import { demoKaynak } from './demo'
import { seferler as demoSeferler } from './demoVeri'
import { kayitKaynagi } from './kayit'

const kim = { firmaId: 'demo', yazabilir: true, kimlikGorur: true }
function kur() {
  const demo = demoKaynak()
  const k = {
    seferler: bellekSeferler(undefined, kim, demoSeferler.map(seferdenKayit)), cariler: bellekCariler(undefined, kim, demoCariler),
    araclar: bellekAraclar(undefined, kim, demoAraclar), suruculer: bellekSuruculer(undefined, kim, demoSuruculer),
  }
  return { demo, k, kaynak: kayitKaynagi(demo.bugun, demo.firma, k) }
}
const ozet = (s: { no: string; durum: string }[]) => s.map((x) => `${x.no}:${x.durum}`)

describe('kayıtlardan okunan veri', () => {
  it('örnek kayıtlarla, eski örnek kaynağın verdiği liste, sayfa ve adetlerin aynısını verir', async () => {
    const { demo, kaynak } = kur()
    for (const f of [{}, { sayfa: 2 }, { sayfaBoyu: 0 }, { durum: 'yolda' as const }, { tur: 'yurtdisi' as const }, { ara: 'tiflis' }, { ara: 'aras' }, { ara: '34 abc' }, { ara: 'mehmet' }, { ara: 'öz-yol' }, { donem: { bas: '2026-12-01', bit: '2026-12-31' } }]) {
      const [a, b] = [await demo.seferler(f), await kaynak.seferler(f)]
      expect(b.toplam, JSON.stringify(f)).toBe(a.toplam)
      expect(ozet(b.satirlar), JSON.stringify(f)).toEqual(ozet(a.satirlar))
      expect(await kaynak.durumSayilari(f), JSON.stringify(f)).toEqual(await demo.durumSayilari(f))
    }
    expect((await kaynak.seferler({ ara: 'tiflis' })).toplam).toBeGreaterThan(0)
  })
  it('cari, araç ve sürücü adları kayıtlardan gelir', async () => {
    const { demo, kaynak } = kur()
    expect((await kaynak.cariler()).map((c) => `${c.id}:${c.ad}:${c.tur}`).sort()).toEqual((await demo.cariler()).map((c) => `${c.id}:${c.ad}:${c.tur}`).sort())
    expect((await kaynak.araclar()).map((a) => `${a.id}:${a.plaka}`).sort()).toEqual((await demo.araclar()).map((a) => `${a.id}:${a.plaka}`).sort())
    expect((await kaynak.suruculer()).map((s) => `${s.id}:${s.ad}`).sort()).toEqual((await demo.suruculer()).map((s) => `${s.id}:${s.ad}`).sort())
  })
  it('araç durumu: açık seferdeki araç "seferde", bakımdaki "bakımda", kalanı "müsait" (eski örnek kaynakla aynı)', async () => {
    const { demo, k, kaynak } = kur()
    const durumlar = async (x: { araclar(): Promise<{ id: string; durum: string }[]> }) => (await x.araclar()).map((a) => `${a.id}:${a.durum}`).sort()
    expect(await durumlar(kaynak)).toEqual(await durumlar(demo))
    // Müsait bir çekici yeni bir sefere atanınca "seferde" olur; sefer teslim edilince yeniden müsaittir.
    const s = await k.seferler.ekle({ ...bosSefer('2026-12-28'), cekiciId: 'c5', dorseId: 'd5', surucuId: 's5', yukler: [{ ...bosYuk('2026-12-28'), musteriId: 'm-ege', yuklemeYeri: 'Manisa', teslimYeri: 'Hopa Limanı' }] })
    const durum = async (id: string) => (await kaynak.araclar()).find((a) => a.id === id)?.durum
    expect([await durum('c5'), await durum('d5')]).toEqual(['seferde', 'seferde'])
    await k.seferler.durumDegistir(s.id, 'teslim_edildi')
    expect([await durum('c5'), await durum('d5')]).toEqual(['musait', 'musait'])
  })
  it('yeni kaydedilen sefer listeye ve adetlere girer; silinen çıkar, geri alınan döner', async () => {
    const { k, kaynak } = kur()
    const once = (await kaynak.seferler({ sayfaBoyu: 0 })).toplam
    const s = await k.seferler.ekle({ ...bosSefer('2026-12-28'), cekiciId: 'c5', surucuId: 's5', yukler: [{ ...bosYuk('2026-12-28'), musteriId: 'm-ege', yuklemeYeri: 'Manisa', teslimYeri: 'Hopa Limanı', navlun: 55000 }] })
    expect((await kaynak.seferler({ sayfaBoyu: 0 })).toplam).toBe(once + 1)
    expect((await kaynak.seferler({ ara: 'hopa limanı' })).satirlar.map((x) => x.no)).toEqual([s.no])
    expect((await kaynak.seferler({ ara: 'ege gıda', durum: 'planlandi' })).satirlar.some((x) => x.id === s.id)).toBe(true)
    await k.seferler.sil([s.id])
    expect((await kaynak.seferler({ sayfaBoyu: 0 })).toplam).toBe(once)
    expect((await kaynak.seferler({ ara: 'hopa limanı' })).toplam).toBe(0)
    await k.seferler.geriAl([s.id])
    expect((await kaynak.seferler({ ara: 'hopa limanı' })).toplam).toBe(1)
  })
  it('silinmiş carinin adı eski seferde aranmaya devam eder', async () => {
    const { k, kaynak } = kur()
    const once = (await kaynak.seferler({ ara: 'aras tekstil' })).toplam
    await k.cariler.sil(['m-aras'])
    expect((await kaynak.seferler({ ara: 'aras tekstil' })).toplam).toBe(once)
  })
  it('kaydı olmayan firmada her şey boştur', async () => {
    const bos = { firmaId: 'yeni', yazabilir: true, kimlikGorur: true }
    const kaynak = kayitKaynagi(() => '2026-12-28', async () => ({ ad: 'Yeni', kullanici: 'K', rol: 'Yönetici' }), {
      seferler: bellekSeferler(undefined, bos), cariler: bellekCariler(undefined, bos), araclar: bellekAraclar(undefined, bos), suruculer: bellekSuruculer(undefined, bos),
    })
    expect(await kaynak.seferler()).toEqual({ satirlar: [], toplam: 0 })
    expect(await kaynak.durumSayilari()).toEqual({})
    expect(kaynak.bugun()).toBe('2026-12-28')
  })
})
