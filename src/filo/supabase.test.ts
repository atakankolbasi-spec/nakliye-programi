import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { bosArac, bosSurucu } from './kural'
import { aractanSatir, satirdanArac, satirdanSurucu, supabaseAraclar, supabaseSuruculer, type AracSatiri, type SurucuSatiri } from './supabase'

const aracSatiri: AracSatiri = {
  id: 'a1', tur: 'dorse', plaka: '34 DRS 456', marka: 'Krone', model: 'Profi Liner', model_yili: 2020, dorse_tipi: 'Tenteli', durum: 'bakimda', notlar: 'lastik', silindi_at: null,
}
const surucuSatiri: SurucuSatiri = { id: 's1', ad: 'Mehmet Yılmaz', telefon: '0532 555 01 44', notlar: 'vizeli', silindi_at: null }

/** Yapılan çağrıları kaydeden ve hazır yanıt veren en küçük Supabase taklidi. */
function taklit(yanit: { satirlar?: unknown[]; rpc?: unknown[]; hata?: { code?: string; message: string } }) {
  const cagri: { tablo?: string; islem?: string; govde?: unknown; alanlar?: string; rpc?: string }[] = []
  const sonuc = () => ({ data: yanit.hata ? null : (yanit.satirlar ?? []), error: yanit.hata ?? null })
  const zincir = (kayit: (typeof cagri)[number]) => {
    const z = {
      select: (alanlar: string) => ((kayit.alanlar = alanlar), z),
      insert: (govde: unknown) => ((kayit.islem = 'insert'), (kayit.govde = govde), z),
      update: (govde: unknown) => ((kayit.islem = 'update'), (kayit.govde = govde), z),
      eq: () => z, in: () => z, order: () => z, range: () => z,
      single: () => Promise.resolve({ data: yanit.hata ? null : (yanit.satirlar ?? [])[0], error: yanit.hata ?? null }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve(sonuc()).then(ok),
    }
    return z
  }
  const sb = {
    from: (tablo: string) => {
      const kayit = { tablo, islem: 'select' }
      cagri.push(kayit)
      return zincir(kayit)
    },
    rpc: (ad: string) => {
      cagri.push({ rpc: ad })
      // Sunucu gibi: istenen aralık kadar satır döner.
      const z = {
        order: () => z,
        range: (bas: number, bit: number) => Promise.resolve({ data: (yanit.rpc ?? []).slice(bas, bit + 1), error: null }),
      }
      return z
    },
  }
  return { sb: sb as unknown as SupabaseClient, cagri }
}
const kod = (k: string) => expect.objectContaining({ kod: k })

describe('araç satırı çevirisi', () => {
  it('veritabanı satırı ekrandaki araca çevrilir', () => {
    expect(satirdanArac(aracSatiri)).toEqual({
      id: 'a1', tur: 'dorse', plaka: '34 DRS 456', marka: 'Krone', model: 'Profi Liner', modelYili: 2020, dorseTipi: 'Tenteli', durum: 'bakimda', not: 'lastik', silindi: false,
    })
    expect(satirdanArac({ ...aracSatiri, silindi_at: '2026-12-01T10:00:00Z' }).silindi).toBe(true)
  })
  it('gönderilen satırda firma, kimlik ve silinme alanı yoktur', () => {
    expect(Object.keys(aractanSatir({ ...bosArac(), plaka: '34 ABC 123' })).sort()).toEqual(['dorse_tipi', 'durum', 'marka', 'model', 'model_yili', 'notlar', 'plaka', 'tur'])
  })
})

describe('supabase araçlar', () => {
  it('eklerken plakayı düzeltip gönderir', async () => {
    const { sb, cagri } = taklit({ satirlar: [aracSatiri] })
    await supabaseAraclar(sb).ekle({ ...bosArac(), plaka: '34abc123' })
    expect(cagri[0]).toMatchObject({ tablo: 'araclar', islem: 'insert', govde: { plaka: '34 ABC 123', tur: 'cekici' } })
  })
  it('aynı plaka hatasını (23505) anlaşılır koda çevirir', async () => {
    const { sb } = taklit({ hata: { code: '23505', message: 'duplicate key value violates unique constraint "araclar_plaka_tek"' } })
    await expect(supabaseAraclar(sb).ekle({ ...bosArac(), plaka: '34 ABC 123' })).rejects.toEqual(kod('plaka_kayitli'))
    await expect(supabaseAraclar(sb).guncelle('a1', { ...bosArac(), plaka: '34 ABC 123' })).rejects.toEqual(kod('plaka_kayitli'))
    await expect(supabaseAraclar(sb).geriAl(['a1'])).rejects.toEqual(kod('plaka_kayitli'))
  })
  it('geçersiz kaydı sunucuya göndermez; değişmeyen satırı yetki yok sayar', async () => {
    const { sb, cagri } = taklit({ satirlar: [] })
    await expect(supabaseAraclar(sb).ekle({ ...bosArac(), plaka: 'A' })).rejects.toEqual(kod('gecersiz_kayit'))
    expect(cagri).toEqual([])
    await expect(supabaseAraclar(sb).guncelle('a1', { ...bosArac(), plaka: '34 ABC 123' })).rejects.toEqual(kod('yetki_yok'))
    await expect(supabaseAraclar(sb).sil(['a1'])).rejects.toEqual(kod('yetki_yok'))
  })
})

describe('supabase sürücüler', () => {
  it('satır çevirisi: kimlik gelmezse boş kalır', () => {
    expect(satirdanSurucu(surucuSatiri)).toEqual({ id: 's1', ad: 'Mehmet Yılmaz', telefon: '0532 555 01 44', tcNo: '', ehliyetNo: '', not: 'vizeli', silindi: false })
    expect(satirdanSurucu(surucuSatiri, { id: 's1', tc_no: '10000000146', ehliyet_no: 'E-1' })).toMatchObject({ tcNo: '10000000146', ehliyetNo: 'E-1' })
  })
  it('kimlik alanlarını tablodan hiç istemez; kimlik gören için ayrı işlevden alıp birleştirir', async () => {
    const { sb, cagri } = taklit({ satirlar: [surucuSatiri], rpc: [{ id: 's1', tc_no: '10000000146', ehliyet_no: 'E-445566' }] })
    const liste = await supabaseSuruculer(sb, true).liste()
    expect(liste[0]).toMatchObject({ ad: 'Mehmet Yılmaz', tcNo: '10000000146', ehliyetNo: 'E-445566' })
    expect(cagri[0]?.alanlar).toBe('id, ad, telefon, notlar, silindi_at')
    expect(cagri[1]).toEqual({ rpc: 'surucu_kimlikleri' })
  })
  it('1000 sürücüden fazlasında kimlikleri sayfa sayfa okur; hiçbiri boş kalmaz', async () => {
    const satirlar = Array.from({ length: 1001 }, (_, i) => ({ ...surucuSatiri, id: `s${i}` }))
    const { sb, cagri } = taklit({ satirlar: [], rpc: satirlar.map((s) => ({ id: s.id, tc_no: '10000000146', ehliyet_no: '' })) })
    // Tablo okuması taklitte tek sayfa döndüğü için satırları elle veriyoruz.
    ;(sb as unknown as { from: unknown }).from = () => { const z = { select: () => z, order: () => z, range: (bas: number, bit: number) => Promise.resolve({ data: satirlar.slice(bas, bit + 1), error: null }) }; return z }
    const liste = await supabaseSuruculer(sb, true).liste()
    expect(liste).toHaveLength(1001)
    expect(liste.filter((s) => s.tcNo === '')).toEqual([])
    expect(cagri.filter((c) => c.rpc)).toHaveLength(2)
  })
  it('kimlik görmeyen için işlevi çağırmaz, kimlik alanlarını göndermez', async () => {
    const { sb, cagri } = taklit({ satirlar: [surucuSatiri] })
    const k = supabaseSuruculer(sb, false)
    expect((await k.liste())[0]).toMatchObject({ tcNo: '', ehliyetNo: '' })
    await k.guncelle('s1', { ...bosSurucu(), ad: 'Mehmet Yılmaz', tcNo: '10000000146' })
    expect(cagri.some((c) => c.rpc)).toBe(false)
    expect(Object.keys(cagri[1]?.govde as object).sort()).toEqual(['ad', 'notlar', 'telefon'])
  })
  it('kimlik gören yazarken kimlik alanlarını gönderir ve yanıtı onlarla tamamlar', async () => {
    const { sb, cagri } = taklit({ satirlar: [surucuSatiri] })
    const s = await supabaseSuruculer(sb, true).ekle({ ...bosSurucu(), ad: ' Mehmet  Yılmaz ', tcNo: '100 000 001 46', ehliyetNo: 'E-1' })
    expect(cagri[0]?.govde).toEqual({ ad: 'Mehmet Yılmaz', telefon: '', notlar: '', tc_no: '10000000146', ehliyet_no: 'E-1' })
    expect(cagri[0]?.alanlar).toBe('id, ad, telefon, notlar, silindi_at')
    expect(s).toMatchObject({ tcNo: '10000000146', ehliyetNo: 'E-1' })
  })
})
