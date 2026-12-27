import { sadelestir } from '../veri/demo'
import type { AracGirdi, AracKaydi, SurucuGirdi, SurucuKaydi } from './tipler'

/** Veritabanındaki sınırlarla aynı (supabase/migrations/0003_filo_suruculer.sql). */
export const ARAC_SINIRI = { plakaEnAz: 2, plaka: 20, marka: 40, model: 40, dorseTipi: 40, yilEnAz: 1950, yilEnCok: 2100, not: 1000 }
export const SURUCU_SINIRI = { adEnAz: 2, ad: 120, telefon: 40, tcNo: 11, ehliyetNo: 30, not: 1000 }

export type AracAlani = keyof AracGirdi
export type AracHataTuru = 'plaka' | 'yil' | 'uzun'
export type SurucuAlani = keyof SurucuGirdi
export type SurucuHataTuru = 'ad' | 'tc' | 'uzun'

export const bosArac = (): AracGirdi => ({ tur: 'cekici', plaka: '', marka: '', model: '', modelYili: null, dorseTipi: '', durum: 'musait', not: '' })
export const bosSurucu = (): SurucuGirdi => ({ ad: '', telefon: '', tcNo: '', ehliyetNo: '', not: '' })

const kirp = (m: string): string => m.replace(/\s+/g, ' ').trim()

/**
 * Plakayı tek biçime getirir: büyük harf, tek boşluk. Türkiye plakası bitişik yazıldıysa
 * ("34abc123") araya boşluk koyar ("34 ABC 123"). Yabancı plakalara dokunmaz.
 */
export function plakaDuzelt(ham: string): string {
  const p = kirp(ham.replace(/[iıİ]/g, 'I').toUpperCase().replace(/[-._/]+/g, ' '))
  const tr = /^(\d{2})([A-Z]{1,3})(\d{2,4})$/.exec(p.replace(/ /g, ''))
  return tr ? `${tr[1]} ${tr[2]} ${tr[3]}` : p
}
/** Karşılaştırma için plaka: yalnızca harf ve rakam. Aynı firmada iki araç aynı düz plakayı taşıyamaz. */
export const plakaDuz = (plaka: string): string => plakaDuzelt(plaka).replace(/[^A-Z0-9]/g, '')

/** Kaydetmeden önce: plakayı düzeltir, boşlukları kırpar; çekicide dorse tipi tutulmaz. */
export function aracTemizle(g: AracGirdi): AracGirdi {
  return {
    tur: g.tur, plaka: plakaDuzelt(g.plaka), marka: kirp(g.marka), model: kirp(g.model), modelYili: g.modelYili,
    dorseTipi: g.tur === 'dorse' ? kirp(g.dorseTipi) : '', durum: g.durum, not: g.not.trim(),
  }
}
/** Temizlenmiş girdideki hatalı alanlar; boş nesne geçerli demektir. */
export function aracDogrula(ham: AracGirdi): Partial<Record<AracAlani, AracHataTuru>> {
  const g = aracTemizle(ham)
  const h: Partial<Record<AracAlani, AracHataTuru>> = {}
  if (g.plaka.length < ARAC_SINIRI.plakaEnAz || g.plaka.length > ARAC_SINIRI.plaka || plakaDuz(g.plaka).length < ARAC_SINIRI.plakaEnAz) h.plaka = 'plaka'
  if (g.modelYili !== null && (!Number.isInteger(g.modelYili) || g.modelYili < ARAC_SINIRI.yilEnAz || g.modelYili > ARAC_SINIRI.yilEnCok)) h.modelYili = 'yil'
  if (g.marka.length > ARAC_SINIRI.marka) h.marka = 'uzun'
  if (g.model.length > ARAC_SINIRI.model) h.model = 'uzun'
  if (g.dorseTipi.length > ARAC_SINIRI.dorseTipi) h.dorseTipi = 'uzun'
  if (g.not.length > ARAC_SINIRI.not) h.not = 'uzun'
  return h
}

export function surucuTemizle(g: SurucuGirdi): SurucuGirdi {
  return { ad: kirp(g.ad), telefon: kirp(g.telefon), tcNo: g.tcNo.replace(/\s+/g, ''), ehliyetNo: kirp(g.ehliyetNo), not: g.not.trim() }
}
export function surucuDogrula(ham: SurucuGirdi): Partial<Record<SurucuAlani, SurucuHataTuru>> {
  const g = surucuTemizle(ham)
  const h: Partial<Record<SurucuAlani, SurucuHataTuru>> = {}
  if (g.ad.length < SURUCU_SINIRI.adEnAz || g.ad.length > SURUCU_SINIRI.ad) h.ad = 'ad'
  if (g.tcNo && !/^\d{11}$/.test(g.tcNo)) h.tcNo = 'tc'
  if (g.telefon.length > SURUCU_SINIRI.telefon) h.telefon = 'uzun'
  if (g.ehliyetNo.length > SURUCU_SINIRI.ehliyetNo) h.ehliyetNo = 'uzun'
  if (g.not.length > SURUCU_SINIRI.not) h.not = 'uzun'
  return h
}

/** Arama: plaka (boşluklu ya da bitişik), marka, model, dorse tipi. */
export function aracAra(a: AracGirdi, aranan: string): boolean {
  const q = sadelestir(aranan.trim())
  if (!q) return true
  const bitisik = q.replace(/\s+/g, '')
  return [a.plaka, a.marka, a.model, `${a.marka} ${a.model}`, a.dorseTipi].some((m) => sadelestir(m).includes(q)) || sadelestir(a.plaka).replace(/\s+/g, '').includes(bitisik)
}
/** Arama: ad ve telefon (telefon rakamları boşluksuz da aranır). */
export function surucuAra(s: SurucuGirdi, aranan: string): boolean {
  const q = sadelestir(aranan.trim())
  if (!q) return true
  const rakam = q.replace(/\D/g, '')
  return sadelestir(s.ad).includes(q) || s.telefon.includes(q) || (rakam.length >= 3 && s.telefon.replace(/\D/g, '').includes(rakam))
}

const sirala = new Intl.Collator('tr', { numeric: true })
/** Önce çekiciler, sonra dorseler; kendi içinde plakaya göre. */
export const plakayaGore = (a: AracKaydi, b: AracKaydi): number =>
  (a.tur === b.tur ? 0 : a.tur === 'cekici' ? -1 : 1) || sirala.compare(a.plaka, b.plaka) || a.id.localeCompare(b.id)
export const adaGore = (a: SurucuKaydi, b: SurucuKaydi): number => sirala.compare(a.ad, b.ad) || a.id.localeCompare(b.id)
