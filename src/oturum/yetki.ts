import type { Firma, Rol } from './tipler'

export const yazabilir = (rol: Rol | null): boolean => rol === 'yonetici' || rol === 'operasyon'
export const yonetebilir = (rol: Rol | null): boolean => rol === 'yonetici'

const gunSayisi = (iso: string): number => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000)

/** ISO güne gün ekler (ay ve yıl sınırını aşar). */
export const gunEkle = (iso: string, gun: number): string =>
  new Date((gunSayisi(iso) + gun) * 86_400_000).toISOString().slice(0, 10)

/** Cihazın yerel tarihine göre bugün (ISO gün). */
export const yerelBugun = (): string => {
  const d = new Date()
  const iki = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`
}

export interface DenemeDurumu {
  deneme: boolean
  /** Bugün hariç kalan gün; son gün 0'dır ve hâlâ yazılabilir. */
  kalanGun: number
  saltOkunur: boolean
}

export function denemeDurumu(f: Firma, bugun: string): DenemeDurumu {
  if (f.durum === 'etkin') return { deneme: false, kalanGun: 0, saltOkunur: false }
  if (f.durum === 'durduruldu') return { deneme: false, kalanGun: 0, saltOkunur: true }
  const kalan = gunSayisi(f.denemeBitis) - gunSayisi(bugun)
  return { deneme: true, kalanGun: Math.max(0, kalan), saltOkunur: kalan < 0 }
}

export const EN_AZ_SIFRE = 8
export const sifreGecerli = (s: string): boolean => s.length >= EN_AZ_SIFRE
export const epostaGecerli = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
export const adGecerli = (s: string): boolean => {
  const n = s.trim().length
  return n >= 2 && n <= 120
}
export const epostaSade = (s: string): string => s.trim().toLowerCase()

export const FIRMA_SINIRI = { adres: 200, telefon: 40 }
/** Belge başlığındaki adres ve telefonu kırpar; sınırı aşıyorsa null. (supabase/migrations/0005_belgeler.sql) */
export function firmaBilgisiTemizle(adres: string, telefon: string): { adres: string; telefon: string } | null {
  const a = adres.replace(/\s+/g, ' ').trim()
  const t = telefon.replace(/\s+/g, ' ').trim()
  return a.length <= FIRMA_SINIRI.adres && t.length <= FIRMA_SINIRI.telefon ? { adres: a, telefon: t } : null
}
