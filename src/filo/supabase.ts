import type { SupabaseClient } from '@supabase/supabase-js'
import { hataCevir } from '../oturum/supabase'
import { OturumHatasi } from '../oturum/tipler'
import { adaGore, aracDogrula, aracTemizle, plakayaGore, surucuDogrula, surucuTemizle } from './kural'
import type { AracDurumu, AracGirdi, AracKaydi, AracKaynagi, AracTuru, SurucuGirdi, SurucuKaydi, SurucuKaynagi } from './tipler'

/** `araclar` tablosunun satırı (supabase/migrations/0003_filo_suruculer.sql). */
export interface AracSatiri {
  id: string
  tur: AracTuru
  plaka: string
  marka: string
  model: string
  model_yili: number | null
  dorse_tipi: string
  durum: AracDurumu
  notlar: string
  silindi_at: string | null
}
/** `suruculer` tablosunun okunabilen alanları. Kimlik bilgileri ayrı işlevden gelir. */
export interface SurucuSatiri {
  id: string
  ad: string
  telefon: string
  notlar: string
  silindi_at: string | null
}
interface KimlikSatiri {
  id: string
  tc_no: string
  ehliyet_no: string
}
type HamHata = Parameters<typeof hataCevir>[0]

const ARAC_ALANLARI = 'id, tur, plaka, marka, model, model_yili, dorse_tipi, durum, notlar, silindi_at'
/** tc_no ve ehliyet_no burada yok: doğrudan okunmalarına veritabanı izin vermez. */
const SURUCU_ALANLARI = 'id, ad, telefon, notlar, silindi_at'
const SAYFA = 1000
/** Aynı plaka firmada zaten varsa veritabanı "tekrar eden kayıt" (23505) hatası verir. */
const aracHatasi = (h: HamHata): OturumHatasi => ((h as { code?: string } | null)?.code === '23505' ? new OturumHatasi('plaka_kayitli') : hataCevir(h))

export const satirdanArac = (s: AracSatiri): AracKaydi => ({
  id: s.id, tur: s.tur, plaka: s.plaka, marka: s.marka, model: s.model, modelYili: s.model_yili, dorseTipi: s.dorse_tipi, durum: s.durum, not: s.notlar,
  silindi: s.silindi_at !== null,
})
/** Yalnızca istemcinin yazabildiği alanlar; firma ve kimlik veritabanında atanır. */
export const aractanSatir = (g: AracGirdi) => ({
  tur: g.tur, plaka: g.plaka, marka: g.marka, model: g.model, model_yili: g.modelYili, dorse_tipi: g.dorseTipi, durum: g.durum, notlar: g.not,
})
export const satirdanSurucu = (s: SurucuSatiri, k?: KimlikSatiri): SurucuKaydi => ({
  id: s.id, ad: s.ad, telefon: s.telefon, tcNo: k?.tc_no ?? '', ehliyetNo: k?.ehliyet_no ?? '', not: s.notlar, silindi: s.silindi_at !== null,
})

/** Bütün satırları sayfa sayfa okur. */
async function hepsiniOku<T>(sb: SupabaseClient, tablo: string, alanlar: string): Promise<T[]> {
  const hepsi: T[] = []
  for (let bas = 0; ; bas += SAYFA) {
    const { data, error } = await sb.from(tablo).select(alanlar).order('id').range(bas, bas + SAYFA - 1)
    if (error) throw hataCevir(error)
    hepsi.push(...((data ?? []) as T[]))
    if ((data ?? []).length < SAYFA) break
  }
  return hepsi
}
/** Kural gereği değişmeyen satır hata vermez, boş döner; bunu "yetki yok" sayarız. */
async function isaretle(sb: SupabaseClient, tablo: string, idler: string[], silindi_at: string | null, cevir: (h: HamHata) => OturumHatasi) {
  if (idler.length === 0) return
  const { data, error } = await sb.from(tablo).update({ silindi_at }).in('id', idler).select('id')
  if (error) throw cevir(error)
  if ((data ?? []).length !== new Set(idler).size) throw new OturumHatasi('yetki_yok')
}

/** Gerçek araç kaynağı. Firma ayrımı, yazma yetkisi ve plaka tekliği veritabanı kurallarıyla sağlanır. */
export function supabaseAraclar(sb: SupabaseClient): AracKaynagi {
  const hazirla = (g: AracGirdi) => {
    if (Object.keys(aracDogrula(g)).length > 0) throw new OturumHatasi('gecersiz_kayit')
    return aractanSatir(aracTemizle(g))
  }
  return {
    liste: async () => (await hepsiniOku<AracSatiri>(sb, 'araclar', ARAC_ALANLARI)).map(satirdanArac).sort(plakayaGore),
    ekle: async (g) => {
      const satir = hazirla(g)
      const { data, error } = await sb.from('araclar').insert(satir).select(ARAC_ALANLARI).single()
      if (error) throw aracHatasi(error)
      return satirdanArac(data as unknown as AracSatiri)
    },
    guncelle: async (id, g) => {
      const yeni = hazirla(g)
      const { data, error } = await sb.from('araclar').update(yeni).eq('id', id).select(ARAC_ALANLARI)
      if (error) throw aracHatasi(error)
      const satir = (data as unknown as AracSatiri[] | null)?.[0]
      if (!satir) throw new OturumHatasi('yetki_yok')
      return satirdanArac(satir)
    },
    sil: (idler) => isaretle(sb, 'araclar', idler, new Date().toISOString(), aracHatasi),
    geriAl: (idler) => isaretle(sb, 'araclar', idler, null, aracHatasi),
  }
}

/**
 * Gerçek sürücü kaynağı. Kimlik ve ehliyet numarası tablodan doğrudan okunamaz;
 * `surucu_kimlikleri` işlevi bunları yalnızca yönetici ve operasyona verir.
 * `kimlikGorur` false ise kimlik alanlarına hiç dokunulmaz (okunmaz, yazılmaz).
 */
export function supabaseSuruculer(sb: SupabaseClient, kimlikGorur: boolean): SurucuKaynagi {
  const hazirla = (g: SurucuGirdi) => {
    if (Object.keys(surucuDogrula(g)).length > 0) throw new OturumHatasi('gecersiz_kayit')
    const t = surucuTemizle(g)
    return { ad: t.ad, telefon: t.telefon, notlar: t.not, ...(kimlikGorur ? { tc_no: t.tcNo, ehliyet_no: t.ehliyetNo } : {}) }
  }
  /** Yazılan satır geri okunurken kimlik alanları gelmez; az önce yazdığımız değerleri ekleriz. */
  const yazilan = (s: SurucuSatiri, g: SurucuGirdi): SurucuKaydi => {
    const t = surucuTemizle(g)
    return satirdanSurucu(s, kimlikGorur ? { id: s.id, tc_no: t.tcNo, ehliyet_no: t.ehliyetNo } : undefined)
  }
  return {
    liste: async () => {
      const satirlar = await hepsiniOku<SurucuSatiri>(sb, 'suruculer', SURUCU_ALANLARI)
      const kimlikler = new Map<string, KimlikSatiri>()
      if (kimlikGorur && satirlar.length > 0) {
        // Sunucu tek yanıtta en çok 1000 satır verir; kimlikler de sayfa sayfa okunur.
        for (let bas = 0; ; bas += SAYFA) {
          const { data, error } = await sb.rpc('surucu_kimlikleri').order('id').range(bas, bas + SAYFA - 1)
          if (error) throw hataCevir(error)
          for (const k of (data ?? []) as KimlikSatiri[]) kimlikler.set(k.id, k)
          if ((data ?? []).length < SAYFA) break
        }
      }
      return satirlar.map((s) => satirdanSurucu(s, kimlikler.get(s.id))).sort(adaGore)
    },
    ekle: async (g) => {
      const satir = hazirla(g)
      const { data, error } = await sb.from('suruculer').insert(satir).select(SURUCU_ALANLARI).single()
      if (error) throw hataCevir(error)
      return yazilan(data as unknown as SurucuSatiri, g)
    },
    guncelle: async (id, g) => {
      const yeni = hazirla(g)
      const { data, error } = await sb.from('suruculer').update(yeni).eq('id', id).select(SURUCU_ALANLARI)
      if (error) throw hataCevir(error)
      const satir = (data as unknown as SurucuSatiri[] | null)?.[0]
      if (!satir) throw new OturumHatasi('yetki_yok')
      return yazilan(satir, g)
    },
    sil: (idler) => isaretle(sb, 'suruculer', idler, new Date().toISOString(), hataCevir),
    geriAl: (idler) => isaretle(sb, 'suruculer', idler, null, hataCevir),
  }
}
