import { describe, expect, it } from 'vitest'
import { yuklemeTarihi } from '../alan/hesap'
import { demoKaynak } from './demo'

const k = demoKaynak()

describe('demo veri kaynağı', () => {
  it('en az 60 sefer, 12 çekici ve örnek firma içerir', async () => {
    expect((await k.seferler({ sayfaBoyu: 0 })).toplam).toBeGreaterThanOrEqual(60)
    expect((await k.araclar()).filter((a) => a.tur === 'cekici')).toHaveLength(12)
    expect(await k.firma()).toEqual({ ad: 'ÖRNEK LOJİSTİK A.Ş.', kullanici: 'Ahmet Yıldız', rol: 'Yönetici', adres: 'Ostim OSB 12. Cad. No 4 Ankara', telefon: '0312 555 01 01' })
  })
  it('varsayılan sayfa 8 satırdır ve yeniden eskiye sıralıdır', async () => {
    const s = await k.seferler()
    expect(s.satirlar.map((x) => x.no)).toEqual(['S-2412', 'S-2411', 'S-2410', 'S-2409', 'S-2408', 'S-2407', 'S-2406', 'S-2405'])
    const hepsi = (await k.seferler({ sayfaBoyu: 0 })).satirlar.map(yuklemeTarihi)
    expect(hepsi).toEqual([...hepsi].sort().reverse())
  })
  it('plaka ile arar', async () => {
    const s = await k.seferler({ ara: '34 ABC', sayfaBoyu: 0 })
    expect(s.toplam).toBeGreaterThan(0)
    const araclar = await k.araclar()
    for (const x of s.satirlar) {
      expect(x.arac.kaynak).toBe('ozmal')
      if (x.arac.kaynak === 'ozmal') expect(araclar.find((a) => a.id === (x.arac as { cekiciId: string }).cekiciId)?.plaka).toBe('34 ABC 123')
    }
  })
  it('müşteri adıyla, büyük-küçük harf ve Türkçe i/İ ayırmadan arar', async () => {
    const kucuk = await k.seferler({ ara: 'aras', sayfaBoyu: 0 })
    const buyuk = await k.seferler({ ara: 'ARAS TEKSTİL', sayfaBoyu: 0 })
    expect(kucuk.toplam).toBeGreaterThan(0)
    expect(buyuk.toplam).toBe(kucuk.toplam)
    expect((await k.seferler({ ara: 'istanbul', sayfaBoyu: 0 })).toplam).toBe((await k.seferler({ ara: 'İSTANBUL', sayfaBoyu: 0 })).toplam)
    expect((await k.seferler({ ara: 'tiflis', sayfaBoyu: 0 })).satirlar.map((x) => x.no)).toContain('S-2409')
  })
  it('I/ı/İ/i ve aksan ayırmadan arar', async () => {
    const say = async (ara: string) => (await k.seferler({ ara, sayfaBoyu: 0 })).toplam
    expect(await say('izm')).toBeGreaterThan(0)
    expect(await say('35 izm 35')).toBe(await say('35 IZM 35'))
    expect(await say('TIFLIS')).toBe(await say('tiflis'))
    expect(await say('munih')).toBe(await say('Münih'))
    expect(await say('usak')).toBe(await say('Uşak'))
    expect(await say('munih')).toBeGreaterThan(0)
  })
  it('duruma ve türe göre süzer', async () => {
    const y = await k.seferler({ durum: 'yolda', sayfaBoyu: 0 })
    expect(y.toplam).toBeGreaterThan(0)
    expect(y.satirlar.every((x) => x.durum === 'yolda')).toBe(true)
    const t = await k.seferler({ tur: 'transit', sayfaBoyu: 0 })
    expect(t.satirlar.every((x) => x.tur === 'transit')).toBe(true)
  })
  it('sayfalar: 2. sayfa 9–16. satırlardır, toplam süzülmüş sayıdır', async () => {
    const hepsi = await k.seferler({ sayfaBoyu: 0 })
    const iki = await k.seferler({ sayfa: 2 })
    expect(iki.toplam).toBe(hepsi.toplam)
    expect(iki.satirlar.map((x) => x.no)).toEqual(hepsi.satirlar.slice(8, 16).map((x) => x.no))
    expect((await k.seferler({ sayfa: 9999 })).satirlar).toEqual([])
    expect((await k.seferler({ sayfa: -1 })).satirlar).toHaveLength(8)
  })
  it('durum sayıları durum filtresini yok sayar ve toplamla tutar', async () => {
    const say = await k.durumSayilari({ durum: 'yolda' })
    const toplam = Object.values(say).reduce((a, b) => a + (b ?? 0), 0)
    expect(toplam).toBe((await k.seferler({ sayfaBoyu: 0 })).toplam)
    expect(say.yolda).toBe((await k.seferler({ durum: 'yolda', sayfaBoyu: 0 })).toplam)
  })
  it('dönem süzgeci yükleme tarihine bakar', async () => {
    const s = await k.seferler({ donem: { bas: '2026-12-22', bit: '2026-12-28' }, sayfaBoyu: 0 })
    expect(s.satirlar.map((x) => x.no).sort()).toEqual(['S-2405', 'S-2406', 'S-2407', 'S-2408', 'S-2409', 'S-2410', 'S-2411', 'S-2412'])
  })
  it('bugün parametresi geçersizse varsayılana döner', () => {
    expect(demoKaynak('2020-01-01').bugun()).toBe('2020-01-01')
    expect(demoKaynak('saçma').bugun()).toBe('2026-12-26')
    expect(demoKaynak('2026-02-31').bugun()).toBe('2026-12-26')
    expect(demoKaynak().bugun()).toBe('2026-12-26')
  })
})
