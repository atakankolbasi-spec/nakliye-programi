import { describe, expect, it } from 'vitest'
import { bellekAraclar, bellekSuruculer } from './bellek'
import { bosArac, bosSurucu } from './kural'
import type { FiloKimligi } from './tipler'

function depo() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const kim = (firmaId: string, ek: Partial<FiloKimligi> = {}): FiloKimligi => ({ firmaId, yazabilir: true, kimlikGorur: true, ...ek })
const arac = (plaka: string, ek = {}) => ({ ...bosArac(), plaka, ...ek })
const surucu = (ad: string, ek = {}) => ({ ...bosSurucu(), ad, ...ek })
const kod = (k: string) => expect.objectContaining({ kod: k })

describe('bellek araçlar', () => {
  it('ekler, temizler, kalıcı tutar ve sıralı listeler', async () => {
    const d = depo()
    const k = bellekAraclar(d, kim('f1'))
    const dorse = await k.ekle(arac('34drs456', { tur: 'dorse', dorseTipi: ' Tenteli ' }))
    const cekici = await k.ekle(arac('34abc123', { marka: ' Volvo ' }))
    expect(cekici).toMatchObject({ plaka: '34 ABC 123', marka: 'Volvo', durum: 'musait', silindi: false })
    expect(dorse).toMatchObject({ plaka: '34 DRS 456', dorseTipi: 'Tenteli' })
    expect((await bellekAraclar(d, kim('f1')).liste()).map((a) => a.plaka)).toEqual(['34 ABC 123', '34 DRS 456'])
  })
  it('firmalar birbirinin araçlarını görmez ve değiştiremez', async () => {
    const d = depo()
    const a = bellekAraclar(d, kim('f1'))
    const b = bellekAraclar(d, kim('f2'))
    const x = await a.ekle(arac('34 ABC 123'))
    expect(await b.liste()).toEqual([])
    await expect(b.guncelle(x.id, arac('06 ELE 06'))).rejects.toEqual(kod('yetki_yok'))
    await expect(b.sil([x.id])).rejects.toEqual(kod('yetki_yok'))
    await b.ekle(arac('34 ABC 123'))
    expect((await a.liste()).map((y) => y.plaka)).toEqual(['34 ABC 123'])
    expect(await b.liste()).toHaveLength(1)
  })
  it('yazma yetkisi olmayan okur ama ekleyemez, değiştiremez, silemez', async () => {
    const d = depo()
    const x = await bellekAraclar(d, kim('f1')).ekle(arac('34 ABC 123'))
    const salt = bellekAraclar(d, kim('f1', { yazabilir: false }))
    expect(await salt.liste()).toHaveLength(1)
    await expect(salt.ekle(arac('34 YTK 01'))).rejects.toEqual(kod('yetki_yok'))
    await expect(salt.guncelle(x.id, arac('34 YTK 01'))).rejects.toEqual(kod('yetki_yok'))
    await expect(salt.sil([x.id])).rejects.toEqual(kod('yetki_yok'))
    await expect(salt.geriAl([x.id])).rejects.toEqual(kod('yetki_yok'))
    expect((await salt.liste())[0]).toMatchObject({ plaka: '34 ABC 123', silindi: false })
  })
  it('geçersiz kaydı reddeder', async () => {
    const k = bellekAraclar(depo(), kim('f1'))
    await expect(k.ekle(arac('A'))).rejects.toEqual(kod('gecersiz_kayit'))
    await expect(k.ekle(arac('34 ABC 123', { modelYili: 1900 }))).rejects.toEqual(kod('gecersiz_kayit'))
    expect(await k.liste()).toEqual([])
  })
  it('aynı plaka ikinci kez eklenemez; yazım farkı sayılmaz', async () => {
    const k = bellekAraclar(depo(), kim('f1'))
    const ilk = await k.ekle(arac('34 ABC 123'))
    const diger = await k.ekle(arac('06 ANK 61'))
    await expect(k.ekle(arac('34abc123', { tur: 'dorse' }))).rejects.toEqual(kod('plaka_kayitli'))
    await expect(k.guncelle(diger.id, arac('34-ABC-123'))).rejects.toEqual(kod('plaka_kayitli'))
    expect(await k.guncelle(ilk.id, arac('34 abc 123', { marka: 'Volvo' }))).toMatchObject({ plaka: '34 ABC 123', marka: 'Volvo' })
    expect(await k.liste()).toHaveLength(2)
  })
  it('silinen aracın plakası yeniden kullanılabilir; plaka doluyken silinen geri alınamaz', async () => {
    const k = bellekAraclar(depo(), kim('f1'))
    const eski = await k.ekle(arac('34 ABC 123'))
    await k.sil([eski.id])
    expect((await k.liste())[0]).toMatchObject({ silindi: true })
    const yeni = await k.ekle(arac('34 ABC 123'))
    await expect(k.geriAl([eski.id])).rejects.toEqual(kod('plaka_kayitli'))
    await k.sil([yeni.id])
    await k.geriAl([eski.id])
    expect((await k.liste()).filter((a) => !a.silindi).map((a) => a.id)).toEqual([eski.id])
  })
  it('tohum listesi yalnızca kaydı olmayan firmaya verilir ve değişiklikten etkilenmez', async () => {
    const tohum = [{ ...arac('34 ABC 123'), id: 'c0', silindi: false }]
    const k = bellekAraclar(undefined, kim('demo'), tohum)
    await k.sil(['c0'])
    expect((await k.liste())[0]?.silindi).toBe(true)
    expect(tohum[0]?.silindi).toBe(false)
  })
})

describe('bellek sürücüler', () => {
  it('ekler, günceller, siler ve geri alır; ada göre sıralar', async () => {
    const d = depo()
    const k = bellekSuruculer(d, kim('f1'))
    const z = await k.ekle(surucu('  Zeki   Öz ', { tcNo: '100 000 001 46' }))
    await k.ekle(surucu('Çağan Ak'))
    expect(z).toMatchObject({ ad: 'Zeki Öz', tcNo: '10000000146', silindi: false })
    expect((await k.liste()).map((s) => s.ad)).toEqual(['Çağan Ak', 'Zeki Öz'])
    expect(await k.guncelle(z.id, surucu('Zeki Öz', { telefon: '0532 555 01 44' }))).toMatchObject({ telefon: '0532 555 01 44', tcNo: '' })
    await k.sil([z.id])
    expect((await bellekSuruculer(d, kim('f1')).liste()).find((s) => s.id === z.id)?.silindi).toBe(true)
    await k.geriAl([z.id])
    expect((await k.liste()).every((s) => !s.silindi)).toBe(true)
  })
  it('firmalar birbirinin sürücülerini görmez ve değiştiremez', async () => {
    const d = depo()
    const x = await bellekSuruculer(d, kim('f1')).ekle(surucu('Mehmet Yılmaz', { tcNo: '10000000146' }))
    const b = bellekSuruculer(d, kim('f2'))
    expect(await b.liste()).toEqual([])
    await expect(b.guncelle(x.id, surucu('Ele Geçirildi'))).rejects.toEqual(kod('yetki_yok'))
    await expect(b.sil([x.id])).rejects.toEqual(kod('yetki_yok'))
  })
  it('kimlik göremeyen kişiye TC ve ehliyet no boş gelir', async () => {
    const d = depo()
    await bellekSuruculer(d, kim('f1')).ekle(surucu('Mehmet Yılmaz', { tcNo: '10000000146', ehliyetNo: 'E-445566' }))
    const goremez = bellekSuruculer(d, kim('f1', { yazabilir: false, kimlikGorur: false }))
    expect((await goremez.liste())[0]).toMatchObject({ ad: 'Mehmet Yılmaz', tcNo: '', ehliyetNo: '' })
    expect((await bellekSuruculer(d, kim('f1')).liste())[0]).toMatchObject({ tcNo: '10000000146', ehliyetNo: 'E-445566' })
  })
  it('kimlik göremeyen biri kaydı değiştirirse kimlik bilgileri silinmez', async () => {
    const d = depo()
    const x = await bellekSuruculer(d, kim('f1')).ekle(surucu('Mehmet Yılmaz', { tcNo: '10000000146', ehliyetNo: 'E-445566' }))
    const goremez = bellekSuruculer(d, kim('f1', { kimlikGorur: false }))
    expect(await goremez.guncelle(x.id, surucu('Mehmet Yılmaz', { telefon: '0532' }))).toMatchObject({ telefon: '0532', tcNo: '' })
    expect((await bellekSuruculer(d, kim('f1')).liste())[0]).toMatchObject({ telefon: '0532', tcNo: '10000000146', ehliyetNo: 'E-445566' })
  })
  it('yazma yetkisi olmayan ve geçersiz kayıt reddedilir', async () => {
    const d = depo()
    await expect(bellekSuruculer(d, kim('f1', { yazabilir: false })).ekle(surucu('Mehmet Yılmaz'))).rejects.toEqual(kod('yetki_yok'))
    await expect(bellekSuruculer(d, kim('f1')).ekle(surucu('M'))).rejects.toEqual(kod('gecersiz_kayit'))
    await expect(bellekSuruculer(d, kim('f1')).ekle(surucu('Mehmet Yılmaz', { tcNo: '12' }))).rejects.toEqual(kod('gecersiz_kayit'))
  })
})
