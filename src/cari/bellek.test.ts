import { describe, expect, it } from 'vitest'
import { bellekCariler } from './bellek'
import { bosCari } from './kural'

function depo() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const girdi = (unvan: string) => ({ ...bosCari(), unvan })
const kod = (p: Promise<unknown>) => p.then(() => 'hata yok', (e: { kod: string }) => e.kod)

describe('bellekteki cariler', () => {
  it('ekler, günceller, ada göre sıralı listeler', async () => {
    const k = bellekCariler(depo(), { firmaId: 'A', yazabilir: true })
    const nova = await k.ekle(girdi(' Nova Kimya A.Ş. '))
    await k.ekle({ ...girdi('Aras Tekstil San. A.Ş.'), kisaAd: 'Aras Tekstil' })
    expect(nova.unvan).toBe('Nova Kimya A.Ş.')
    expect((await k.liste()).map((c) => c.unvan)).toEqual(['Aras Tekstil San. A.Ş.', 'Nova Kimya A.Ş.'])
    const g = await k.guncelle(nova.id, { ...girdi('Nova Kimya A.Ş.'), vadeGun: 30 })
    expect(g.vadeGun).toBe(30)
    expect((await k.liste()).find((c) => c.id === nova.id)?.vadeGun).toBe(30)
  })
  it('firmalar birbirinin carisini göremez, değiştiremez, silemez', async () => {
    const d = depo()
    const a = bellekCariler(d, { firmaId: 'A', yazabilir: true })
    const b = bellekCariler(d, { firmaId: 'B', yazabilir: true })
    const c = await a.ekle(girdi('Aras Tekstil'))
    await b.ekle(girdi('Batum Trade'))
    expect((await a.liste()).map((x) => x.unvan)).toEqual(['Aras Tekstil'])
    expect((await b.liste()).map((x) => x.unvan)).toEqual(['Batum Trade'])
    expect(await kod(b.guncelle(c.id, girdi('Ele Geçirildi')))).toBe('yetki_yok')
    expect(await kod(b.sil([c.id]))).toBe('yetki_yok')
    expect((await a.liste())[0]).toMatchObject({ unvan: 'Aras Tekstil', silindi: false })
  })
  it('yazma yetkisi olmayan okur ama ekleyemez, değiştiremez, silemez', async () => {
    const d = depo()
    const c = await bellekCariler(d, { firmaId: 'A', yazabilir: true }).ekle(girdi('Aras Tekstil'))
    const izleyen = bellekCariler(d, { firmaId: 'A', yazabilir: false })
    expect(await izleyen.liste()).toHaveLength(1)
    expect(await kod(izleyen.ekle(girdi('Yetkisiz Cari')))).toBe('yetki_yok')
    expect(await kod(izleyen.guncelle(c.id, girdi('Yetkisiz')))).toBe('yetki_yok')
    expect(await kod(izleyen.sil([c.id]))).toBe('yetki_yok')
    expect(await kod(izleyen.geriAl([c.id]))).toBe('yetki_yok')
    expect((await izleyen.liste())[0]).toMatchObject({ unvan: 'Aras Tekstil', silindi: false })
  })
  it('silinen cari listede silinmiş olarak durur ve geri alınır', async () => {
    const k = bellekCariler(depo(), { firmaId: 'A', yazabilir: true })
    const c = await k.ekle(girdi('Aras Tekstil'))
    await k.sil([c.id])
    expect((await k.liste())[0].silindi).toBe(true)
    await k.geriAl([c.id])
    expect((await k.liste())[0].silindi).toBe(false)
  })
  it('geçersiz kayıt reddedilir ve hiçbir şey yazılmaz', async () => {
    const k = bellekCariler(depo(), { firmaId: 'A', yazabilir: true })
    expect(await kod(k.ekle(girdi('A')))).toBe('gecersiz_kayit')
    expect(await kod(k.ekle({ ...girdi('Aras Tekstil'), vadeGun: 400 }))).toBe('gecersiz_kayit')
    expect(await k.liste()).toEqual([])
  })
  it('başlangıç verisi yalnızca kaydı olmayan firmaya verilir; depo yoksa bellekte tutulur', async () => {
    const tohum = [{ ...girdi('Örnek Cari'), id: 'm-1', silindi: false }]
    const k = bellekCariler(undefined, { firmaId: 'demo', yazabilir: true }, tohum)
    expect(await k.liste()).toHaveLength(1)
    await k.ekle(girdi('Yeni Cari'))
    expect(await k.liste()).toHaveLength(2)
    expect(tohum).toHaveLength(1)
  })
  it('bozuk depo içeriği boş liste sayılır', async () => {
    const d = depo()
    d.setItem('nakliye-cari-v1', '{bozuk')
    expect(await bellekCariler(d, { firmaId: 'A', yazabilir: true }).liste()).toEqual([])
  })
})
