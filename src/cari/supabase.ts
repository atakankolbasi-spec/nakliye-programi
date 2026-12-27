import type { SupabaseClient } from '@supabase/supabase-js'
import { hataCevir } from '../oturum/supabase'
import { OturumHatasi } from '../oturum/tipler'
import { adaGore, cariDogrula, cariTemizle } from './kural'
import type { CariAdresi, CariGirdi, CariKaydi, CariKaynagi, CariTuru } from './tipler'

/** `cariler` tablosunun satırı (supabase/migrations/0002_cariler.sql). */
export interface CariSatiri {
  id: string
  tur: CariTuru
  unvan: string
  kisa_ad: string
  vergi_dairesi: string
  vergi_no: string
  yetkili: string
  telefon: string
  eposta: string
  sehir: string
  vade_gun: number
  notlar: string
  adresler: unknown
  silindi_at: string | null
}

const metin = (v: unknown): string => (typeof v === 'string' ? v : '')
/** Veritabanındaki adres listesi serbest biçimlidir; bozuk ya da eksik öğeler güvenle okunur. */
const adresler = (v: unknown): CariAdresi[] =>
  Array.isArray(v)
    ? v.filter((a): a is Record<string, unknown> => !!a && typeof a === 'object').map((a) => ({ baslik: metin(a.baslik), sehir: metin(a.sehir), adres: metin(a.adres) }))
    : []

export const satirdanCari = (s: CariSatiri): CariKaydi => ({
  id: s.id, tur: s.tur, unvan: s.unvan, kisaAd: s.kisa_ad, vergiDairesi: s.vergi_dairesi, vergiNo: s.vergi_no, yetkili: s.yetkili,
  telefon: s.telefon, eposta: s.eposta, sehir: s.sehir, vadeGun: s.vade_gun, not: s.notlar, adresler: adresler(s.adresler), silindi: s.silindi_at !== null,
})
/** Yalnızca istemcinin yazabildiği alanlar; firma ve kimlik veritabanında atanır. */
export const caridenSatir = (g: CariGirdi) => ({
  tur: g.tur, unvan: g.unvan, kisa_ad: g.kisaAd, vergi_dairesi: g.vergiDairesi, vergi_no: g.vergiNo, yetkili: g.yetkili,
  telefon: g.telefon, eposta: g.eposta, sehir: g.sehir, vade_gun: g.vadeGun, notlar: g.not, adresler: g.adresler,
})

const SAYFA = 1000

/** Gerçek cari kaynağı. Firma ayrımı ve yazma yetkisi veritabanı kurallarıyla sağlanır. */
export function supabaseCariler(sb: SupabaseClient): CariKaynagi {
  const hazirla = (g: CariGirdi) => {
    if (Object.keys(cariDogrula(g)).length > 0) throw new OturumHatasi('gecersiz_kayit')
    return caridenSatir(cariTemizle(g))
  }
  /** Kural gereği değişmeyen satır hata vermez, boş döner; bunu "yetki yok" sayarız. */
  const isaretle = async (idler: string[], silindi_at: string | null) => {
    if (idler.length === 0) return
    const { data, error } = await sb.from('cariler').update({ silindi_at }).in('id', idler).select('id')
    if (error) throw hataCevir(error)
    if ((data ?? []).length !== new Set(idler).size) throw new OturumHatasi('yetki_yok')
  }
  return {
    liste: async () => {
      const hepsi: CariKaydi[] = []
      for (let bas = 0; ; bas += SAYFA) {
        const { data, error } = await sb.from('cariler').select('*').order('id').range(bas, bas + SAYFA - 1)
        if (error) throw hataCevir(error)
        hepsi.push(...(data as CariSatiri[]).map(satirdanCari))
        if ((data ?? []).length < SAYFA) break
      }
      return hepsi.sort(adaGore)
    },
    ekle: async (g) => {
      const { data, error } = await sb.from('cariler').insert(hazirla(g)).select('*').single()
      if (error) throw hataCevir(error)
      return satirdanCari(data as CariSatiri)
    },
    guncelle: async (id, g) => {
      const { data, error } = await sb.from('cariler').update(hazirla(g)).eq('id', id).select('*')
      if (error) throw hataCevir(error)
      const satir = (data as CariSatiri[] | null)?.[0]
      if (!satir) throw new OturumHatasi('yetki_yok')
      return satirdanCari(satir)
    },
    sil: (idler) => isaretle(idler, new Date().toISOString()),
    geriAl: (idler) => isaretle(idler, null),
  }
}
