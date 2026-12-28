import { describe, expect, it } from 'vitest'
import { seferler as demoSeferler } from '../veri/demoVeri'
import { bellekSeferler, seferdenKayit } from './bellek'
import { bosSefer, bosYuk, kayittanSefer } from './kural'
import type { SeferGirdi, YukGirdi } from './tipler'

function depo() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const BUGUN = '2026-12-28'
const yuk = (ek: Partial<YukGirdi> = {}): YukGirdi => ({ ...bosYuk(BUGUN), musteriId: 'm1', yuklemeYeri: 'Ankara', teslimYeri: 'Rotterdam', navlun: 2650, ...ek })
const girdi = (ek: Partial<SeferGirdi> = {}): SeferGirdi => ({ ...bosSefer(BUGUN), cekiciId: 'c1', surucuId: 's1', yukler: [yuk()], ...ek })
const kod = (p: Promise<unknown>) => p.then(() => 'hata yok', (e: { kod: string }) => e.kod)

describe('bellekteki seferler', () => {
  it('ekler; numara SF-1001\'den başlar ve sırayla ilerler', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const a = await k.ekle(girdi())
    const b = await k.ekle(girdi({ yukler: [yuk(), yuk({ musteriId: 'm2' })] }))
    expect([a.no, b.no]).toEqual(['SF-1001', 'SF-1002'])
    expect(a.silindi).toBe(false)
    expect(b.yukler).toHaveLength(2)
    expect(new Set(b.yukler.map((y) => y.id)).size).toBe(2)
    expect((await k.liste()).map((s) => s.no)).toEqual(['SF-1001', 'SF-1002'])
  })
  it('her yük sıradaki CMR numarasını alır; düzenlemede korunur, çıkarılanın numarası yeniden verilmez', async () => {
    const d = depo()
    const k = bellekSeferler(d, { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi({ yukler: [yuk(), yuk({ musteriId: 'm2' })] }))
    expect(s.yukler.map((y) => y.cmrNo)).toEqual(['CMR-0001', 'CMR-0002'])
    const [y1, y2] = s.yukler
    // Sıra değişir, biri çıkar, yenisi eklenir.
    const g = await k.guncelle(s.id, girdi({ yukler: [{ ...y2, ambalaj: 'Koli' }, yuk({ musteriId: 'm3' })] }))
    expect(g.yukler.map((y) => y.cmrNo)).toEqual(['CMR-0002', 'CMR-0003'])
    expect(g.yukler[0]).toMatchObject({ id: y2.id, ambalaj: 'Koli' })
    // Gönderilen numara dikkate alınmaz; kayıttaki korunur.
    const h = await k.guncelle(s.id, girdi({ yukler: [{ ...g.yukler[0], cmrNo: 'CMR-9999' } as YukGirdi] }))
    expect(h.yukler[0].cmrNo).toBe('CMR-0002')
    expect((await k.ekle(girdi())).yukler[0].cmrNo).toBe('CMR-0004')
    expect(y1.cmrNo).toBe('CMR-0001')
    // Sayaç firmaya özeldir ve depoda saklanır.
    expect((await bellekSeferler(d, { firmaId: 'B', yazabilir: true }).ekle(girdi())).yukler[0].cmrNo).toBe('CMR-0001')
    expect((await bellekSeferler(d, { firmaId: 'A', yazabilir: true }).ekle(girdi())).yukler[0].cmrNo).toBe('CMR-0005')
  })
  it('silinen seferin numarası yeniden verilmez', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    await k.ekle(girdi())
    const b = await k.ekle(girdi())
    await k.sil([b.id])
    expect((await k.ekle(girdi())).no).toBe('SF-1003')
  })
  it('günceller: numara değişmez; kalan yükün kimliği korunur, çıkarılan gider, yenisi kimlik alır', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi({ yukler: [yuk(), yuk({ musteriId: 'm2' })] }))
    const [y1, y2] = s.yukler
    const g = await k.guncelle(s.id, girdi({ durum: 'yolda', yukler: [yuk({ musteriId: 'm3' }), { ...y1, navlun: 2800 }] }))
    expect(g.no).toBe('SF-1001')
    expect(g.durum).toBe('yolda')
    expect(g.yukler.map((y) => y.musteriId)).toEqual(['m3', 'm1'])
    expect(g.yukler[1]).toMatchObject({ id: y1.id, navlun: 2800 })
    expect(g.yukler.some((y) => y.id === y2.id)).toBe(false)
    expect((await k.liste())[0].yukler).toEqual(g.yukler)
  })
  it('başka seferin yükü bu sefere taşınamaz', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const a = await k.ekle(girdi())
    const b = await k.ekle(girdi())
    expect(await kod(k.guncelle(b.id, girdi({ yukler: [{ ...a.yukler[0] }] })))).toBe('gecersiz_kayit')
    expect(await kod(k.ekle(girdi({ yukler: [{ ...a.yukler[0] }] })))).toBe('gecersiz_kayit')
    expect((await k.liste()).find((s) => s.id === b.id)?.yukler[0].id).toBe(b.yukler[0].id)
  })
  it('durum değişir, silinir ve geri alınır; silinen kaybolmaz', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi())
    await k.durumDegistir(s.id, 'teslim_edildi')
    await k.sil([s.id])
    expect(await k.liste()).toMatchObject([{ id: s.id, durum: 'teslim_edildi', silindi: true }])
    await k.geriAl([s.id])
    expect((await k.liste())[0].silindi).toBe(false)
  })
  it('boşaltma sırası kaydedilir; düzenlemede korunur, yeni yük sırasız başlar', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi({ yukler: [yuk(), yuk({ musteriId: 'm2' }), yuk({ musteriId: 'm3' })] }))
    expect(s.yukler.map((y) => y.bosaltma)).toEqual([null, null, null])
    const [a, b, c] = s.yukler.map((y) => y.id)
    await k.bosaltmaSirala(s.id, [b, c, a])
    const sonra = (await k.liste())[0]
    expect(sonra.yukler.map((y) => y.bosaltma)).toEqual([3, 1, 2])
    expect(sonra.yukler.map((y) => y.id)).toEqual([a, b, c])
    const duzenli = await k.guncelle(s.id, girdi({ yukler: [{ ...sonra.yukler[1] }, { ...sonra.yukler[0] }, yuk({ musteriId: 'm4' })] }))
    expect(duzenli.yukler.map((y) => y.bosaltma)).toEqual([1, 3, null])
  })
  it('boşaltma sırası: eksik, fazla, yinelenen ya da yabancı yük reddedilir ve iz bırakmaz', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi({ yukler: [yuk(), yuk({ musteriId: 'm2' })] }))
    const oteki = await k.ekle(girdi())
    const [a, b] = s.yukler.map((y) => y.id)
    expect(await kod(k.bosaltmaSirala(s.id, [a]))).toBe('gecersiz_kayit')
    expect(await kod(k.bosaltmaSirala(s.id, [a, a]))).toBe('gecersiz_kayit')
    expect(await kod(k.bosaltmaSirala(s.id, [a, b, oteki.yukler[0].id]))).toBe('gecersiz_kayit')
    expect(await kod(k.bosaltmaSirala(s.id, [a, oteki.yukler[0].id]))).toBe('gecersiz_kayit')
    expect(await kod(k.bosaltmaSirala('yok', [a, b]))).toBe('yetki_yok')
    await k.sil([s.id])
    expect(await kod(k.bosaltmaSirala(s.id, [a, b]))).toBe('gecersiz_kayit')
    expect((await k.liste()).flatMap((x) => x.yukler.map((y) => y.bosaltma))).toEqual([null, null, null])
  })
  it('boşaltma sırası: başka firma ve yazma yetkisi olmayan değiştiremez', async () => {
    const d = depo()
    const k = bellekSeferler(d, { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi({ yukler: [yuk(), yuk({ musteriId: 'm2' })] }))
    const idler = s.yukler.map((y) => y.id)
    expect(await kod(bellekSeferler(d, { firmaId: 'B', yazabilir: true }).bosaltmaSirala(s.id, idler))).toBe('yetki_yok')
    expect(await kod(bellekSeferler(d, { firmaId: 'A', yazabilir: false }).bosaltmaSirala(s.id, idler))).toBe('yetki_yok')
    expect((await k.liste())[0].yukler.map((y) => y.bosaltma)).toEqual([null, null])
  })
  it('firmalar birbirinin seferini göremez, değiştiremez, silemez; numaraları ayrıdır', async () => {
    const d = depo()
    const a = bellekSeferler(d, { firmaId: 'A', yazabilir: true })
    const b = bellekSeferler(d, { firmaId: 'B', yazabilir: true })
    const s = await a.ekle(girdi())
    expect((await b.ekle(girdi())).no).toBe('SF-1001')
    expect(await a.liste()).toHaveLength(1)
    expect((await b.liste()).some((x) => x.id === s.id)).toBe(false)
    expect(await kod(b.guncelle(s.id, girdi({ durum: 'iptal' })))).toBe('yetki_yok')
    expect(await kod(b.durumDegistir(s.id, 'iptal'))).toBe('yetki_yok')
    expect(await kod(b.sil([s.id]))).toBe('yetki_yok')
    expect(await kod(b.geriAl([s.id]))).toBe('yetki_yok')
    expect((await a.liste())[0]).toMatchObject({ durum: 'planlandi', silindi: false })
  })
  it('yazma yetkisi olmayan okur ama hiçbir şeyi değiştiremez', async () => {
    const d = depo()
    const s = await bellekSeferler(d, { firmaId: 'A', yazabilir: true }).ekle(girdi())
    const k = bellekSeferler(d, { firmaId: 'A', yazabilir: false })
    expect(await k.liste()).toHaveLength(1)
    expect(await kod(k.ekle(girdi()))).toBe('yetki_yok')
    expect(await kod(k.guncelle(s.id, girdi()))).toBe('yetki_yok')
    expect(await kod(k.durumDegistir(s.id, 'yolda'))).toBe('yetki_yok')
    expect(await kod(k.sil([s.id]))).toBe('yetki_yok')
    expect(await kod(k.geriAl([s.id]))).toBe('yetki_yok')
  })
  it('geçersiz kayıt reddedilir ve iz bırakmaz', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    expect(await kod(k.ekle(bosSefer(BUGUN)))).toBe('gecersiz_kayit')
    expect(await kod(k.ekle(girdi({ yukler: [] })))).toBe('gecersiz_kayit')
    expect(await k.liste()).toEqual([])
    expect((await k.ekle(girdi())).no).toBe('SF-1001')
  })
  it('kaydederken temizler: plaka düzelir, boşluklar kırpılır', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi({ aracKaynak: 'tedarikci', tedarikciId: 't1', tedPlaka: '35ozy35', yukler: [yuk({ teslimYeri: '  Köln ' })] }))
    expect(s).toMatchObject({ tedPlaka: '35 OZY 35', cekiciId: '', surucuId: '' })
    expect(s.yukler[0].teslimYeri).toBe('Köln')
  })
  it('kayıtlar depoda kalır; bozuk depo boş sayılır', async () => {
    const d = depo()
    await bellekSeferler(d, { firmaId: 'A', yazabilir: true }).ekle(girdi())
    expect(await bellekSeferler(d, { firmaId: 'A', yazabilir: true }).liste()).toHaveLength(1)
    d.setItem('nakliye-sefer-v1', '{bozuk')
    expect(await bellekSeferler(d, { firmaId: 'A', yazabilir: true }).liste()).toEqual([])
  })
  it('döndürülen kayıt değiştirilse de kaynak etkilenmez', async () => {
    const k = bellekSeferler(depo(), { firmaId: 'A', yazabilir: true })
    const s = await k.ekle(girdi())
    s.yukler[0].navlun = 1
    s.durum = 'iptal'
    expect((await k.liste())[0]).toMatchObject({ durum: 'planlandi', yukler: [{ navlun: 2650 }] })
  })
})

describe('örnek seferlerin kayda çevrilmesi', () => {
  it('örnek veri başlangıç listesi olur; yeni sefer en büyük numaranın ardından gelir', async () => {
    const tohum = demoSeferler.map(seferdenKayit)
    const k = bellekSeferler(undefined, { firmaId: 'demo', yazabilir: true }, tohum)
    expect(await k.liste()).toHaveLength(demoSeferler.length)
    const enBuyuk = Math.max(...demoSeferler.map((s) => Number(s.no.replace(/\D/g, ''))))
    expect((await k.ekle(girdi())).no).toBe(`SF-${enBuyuk + 1}`)
    expect(tohum).toHaveLength(demoSeferler.length)
  })
  it('çevrilip geri çevrilen örnek sefer aynı kalır', () => {
    for (const s of demoSeferler) expect(kayittanSefer(seferdenKayit(s))).toEqual({ ...s, yukler: s.yukler.map((y) => ({ palet: 0, kg: 0, m3: 0, ldm: 0, ...y })) })
  })
})
