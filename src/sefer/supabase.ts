import type { SupabaseClient } from '@supabase/supabase-js'
import type { ParaBirimi, SeferDurumu, SeferTuru } from '../alan/tipler'
import { hataCevir } from '../oturum/supabase'
import { OturumHatasi } from '../oturum/tipler'
import { cmrNoYaz, seferDogrula, seferTemizle } from './kural'
import type { SeferGirdi, SeferKaydi, SeferKaynagi, YukGirdi, YukKaydi } from './tipler'

/** `sefer_yukleri` tablosunun satırı (supabase/migrations/0004_seferler.sql, 0005_belgeler.sql, 0006_yukleme_plani.sql). Sayılar metin olarak da gelebilir. */
export interface YukSatiri {
  id: string
  sira: number
  musteri_id: string
  yukleme_yeri: string
  yukleme_tarihi: string
  teslim_yeri: string
  teslim_tarihi: string
  navlun: number | string
  vade_gun: number
  palet: number
  kg: number | string
  m3: number | string
  ldm: number | string
  gonderici: string
  alici: string
  mal_cinsi: string
  gonderici_adres: string
  alici_adres: string
  ambalaj: string
  cmr_sira: number
  bosaltma_sira: number | null
}
/** `seferler` tablosunun satırı, yükleriyle birlikte. */
export interface SeferSatiri {
  id: string
  no: string
  tur: SeferTuru
  durum: SeferDurumu
  para_birimi: ParaBirimi
  kur: number | string
  km: number | null
  arac_kaynak: 'ozmal' | 'tedarikci'
  cekici_id: string | null
  dorse_id: string | null
  surucu_id: string | null
  tedarikci_id: string | null
  ted_plaka: string
  ted_surucu: string
  alis_navlunu: number | string
  masraf_yakit: number | string
  masraf_yol: number | string
  masraf_surucu: number | string
  masraf_diger: number | string
  notlar: string
  silindi_at: string | null
  sefer_yukleri: YukSatiri[]
}

const YUK_ALANLARI = 'id, sira, musteri_id, yukleme_yeri, yukleme_tarihi, teslim_yeri, teslim_tarihi, navlun, vade_gun, palet, kg, m3, ldm, gonderici, alici, mal_cinsi, gonderici_adres, alici_adres, ambalaj, cmr_sira, bosaltma_sira'
const SEFER_ALANLARI = `id, no, tur, durum, para_birimi, kur, km, arac_kaynak, cekici_id, dorse_id, surucu_id, tedarikci_id, ted_plaka, ted_surucu, alis_navlunu, masraf_yakit, masraf_yol, masraf_surucu, masraf_diger, notlar, silindi_at, sefer_yukleri(${YUK_ALANLARI})`
const SAYFA = 500
const n = (v: number | string | null): number => Number(v ?? 0)

export const satirdanYuk = (y: YukSatiri): YukKaydi => ({
  id: y.id, musteriId: y.musteri_id, yuklemeYeri: y.yukleme_yeri, yuklemeTarihi: y.yukleme_tarihi, teslimYeri: y.teslim_yeri, teslimTarihi: y.teslim_tarihi,
  navlun: n(y.navlun), vadeGun: y.vade_gun, palet: y.palet, kg: n(y.kg), m3: n(y.m3), ldm: n(y.ldm), gonderici: y.gonderici, alici: y.alici, malCinsi: y.mal_cinsi,
  gondericiAdres: y.gonderici_adres, aliciAdres: y.alici_adres, ambalaj: y.ambalaj, cmrNo: cmrNoYaz(y.cmr_sira), bosaltma: y.bosaltma_sira ?? null,
})
export const satirdanSefer = (s: SeferSatiri): SeferKaydi => ({
  id: s.id, no: s.no, silindi: s.silindi_at !== null, tur: s.tur, durum: s.durum, paraBirimi: s.para_birimi, kur: n(s.kur), km: s.km,
  aracKaynak: s.arac_kaynak, cekiciId: s.cekici_id ?? '', dorseId: s.dorse_id ?? '', surucuId: s.surucu_id ?? '',
  tedarikciId: s.tedarikci_id ?? '', tedPlaka: s.ted_plaka, tedSurucu: s.ted_surucu, alisNavlunu: n(s.alis_navlunu),
  masraf: { yakit: n(s.masraf_yakit), yol: n(s.masraf_yol), surucu: n(s.masraf_surucu), diger: n(s.masraf_diger) },
  not: s.notlar,
  yukler: [...s.sefer_yukleri].sort((a, b) => a.sira - b.sira).map(satirdanYuk),
})
/** sefer_kaydet işlevine giden sefer bilgisi. Firma, numara ve kimlik veritabanında atanır. */
export const sefertenSatir = (g: SeferGirdi) => ({
  tur: g.tur, durum: g.durum, para_birimi: g.paraBirimi, kur: g.kur, km: g.km, arac_kaynak: g.aracKaynak,
  cekici_id: g.cekiciId, dorse_id: g.dorseId, surucu_id: g.surucuId, tedarikci_id: g.tedarikciId, ted_plaka: g.tedPlaka, ted_surucu: g.tedSurucu,
  alis_navlunu: g.alisNavlunu, masraf_yakit: g.masraf.yakit, masraf_yol: g.masraf.yol, masraf_surucu: g.masraf.surucu, masraf_diger: g.masraf.diger, notlar: g.not,
})
export const yuktenSatir = (y: YukGirdi) => ({
  ...(y.id ? { id: y.id } : {}), musteri_id: y.musteriId, yukleme_yeri: y.yuklemeYeri, yukleme_tarihi: y.yuklemeTarihi, teslim_yeri: y.teslimYeri, teslim_tarihi: y.teslimTarihi,
  navlun: y.navlun, vade_gun: y.vadeGun, palet: y.palet, kg: y.kg, m3: y.m3, ldm: y.ldm, gonderici: y.gonderici, alici: y.alici, mal_cinsi: y.malCinsi,
  gonderici_adres: y.gondericiAdres, alici_adres: y.aliciAdres, ambalaj: y.ambalaj,
})

/** Gerçek sefer kaynağı. Firma ayrımı, yazma yetkisi, numara ve yük bütünlüğü veritabanı kurallarıyla sağlanır. */
export function supabaseSeferler(sb: SupabaseClient): SeferKaynagi {
  const kaydet = async (id: string | null, g: SeferGirdi): Promise<SeferKaydi> => {
    if (Object.keys(seferDogrula(g)).length > 0) throw new OturumHatasi('gecersiz_kayit')
    const temiz = seferTemizle(g)
    const { data: yeniId, error } = await sb.rpc('sefer_kaydet', { p_id: id, p_sefer: sefertenSatir(temiz), p_yukler: temiz.yukler.map(yuktenSatir) })
    if (error) throw hataCevir(error)
    // Kayıt başarılı oldu; okuma bir kez aksarsa yeniden denenir (hata verip kullanıcıya ikinci kez kaydettirmemek için).
    for (let deneme = 0; ; deneme++) {
      const { data, error: okumaHatasi } = await sb.from('seferler').select(SEFER_ALANLARI).eq('id', yeniId as string).single()
      if (!okumaHatasi) return satirdanSefer(data as unknown as SeferSatiri)
      if (deneme >= 2) throw hataCevir(okumaHatasi)
    }
  }
  /** Kural gereği değişmeyen satır hata vermez, boş döner; bunu "yetki yok" sayarız. */
  const isaretle = async (idler: string[], degisiklik: { durum: SeferDurumu } | { silindi_at: string | null }) => {
    if (idler.length === 0) return
    const { data, error } = await sb.from('seferler').update(degisiklik).in('id', idler).select('id')
    if (error) throw hataCevir(error)
    if ((data ?? []).length !== new Set(idler).size) throw new OturumHatasi('yetki_yok')
  }
  return {
    liste: async () => {
      const hepsi: SeferSatiri[] = []
      for (let bas = 0; ; bas += SAYFA) {
        const { data, error } = await sb.from('seferler').select(SEFER_ALANLARI).order('id').range(bas, bas + SAYFA - 1)
        if (error) throw hataCevir(error)
        hepsi.push(...((data ?? []) as unknown as SeferSatiri[]))
        if ((data ?? []).length < SAYFA) break
      }
      return hepsi.map(satirdanSefer)
    },
    ekle: (g) => kaydet(null, g),
    guncelle: (id, g) => kaydet(id, g),
    durumDegistir: (id, durum) => isaretle([id], { durum }),
    sil: (idler) => isaretle(idler, { silindi_at: new Date().toISOString() }),
    geriAl: (idler) => isaretle(idler, { silindi_at: null }),
    bosaltmaSirala: async (seferId, yukIdler) => {
      const { error } = await sb.rpc('sefer_bosaltma_sirala', { p_sefer_id: seferId, p_yukler: yukIdler })
      if (error) throw hataCevir(error)
    },
  }
}
