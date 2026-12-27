import { epostaGecerli } from '../oturum/yetki'
import { sadelestir } from '../veri/demo'
import type { CariAdresi, CariGirdi } from './tipler'

/** Veritabanındaki sınırlarla aynı (supabase/migrations/0002_cariler.sql). */
export const SINIR = { unvanEnAz: 2, unvan: 200, kisaAd: 60, vergiDairesi: 60, vergiNo: 30, yetkili: 120, telefon: 40, eposta: 120, sehir: 60, vade: 365, not: 1000 }
export const ADRES_SINIRI = 20
const ADRES = { baslik: 40, sehir: 60, adres: 200 }

export type CariAlani = keyof CariGirdi
/** Hata anahtarları; ekranda `tr.cariler.hata[...]` ile yazıya çevrilir. */
export type CariHataTuru = 'unvan' | 'vade' | 'eposta' | 'uzun' | 'adresSayisi'

export const bosCari = (): CariGirdi => ({
  tur: 'musteri', unvan: '', kisaAd: '', vergiDairesi: '', vergiNo: '', yetkili: '', telefon: '', eposta: '', sehir: '', vadeGun: 0, not: '', adresler: [],
})
export const bosAdres = (): CariAdresi => ({ baslik: '', sehir: '', adres: '' })

const kirp = (m: string): string => m.replace(/\s+/g, ' ').trim()

/** Kaydetmeden önce: boşlukları kırpar, e-postayı küçük harfe çevirir, boş adres satırlarını atar. */
export function cariTemizle(g: CariGirdi): CariGirdi {
  return {
    tur: g.tur,
    unvan: kirp(g.unvan),
    kisaAd: kirp(g.kisaAd),
    vergiDairesi: kirp(g.vergiDairesi),
    vergiNo: kirp(g.vergiNo),
    yetkili: kirp(g.yetkili),
    telefon: kirp(g.telefon),
    eposta: g.eposta.trim().toLowerCase(),
    sehir: kirp(g.sehir),
    vadeGun: g.vadeGun,
    not: g.not.trim(),
    adresler: g.adresler
      .map((a) => ({ baslik: kirp(a.baslik), sehir: kirp(a.sehir), adres: kirp(a.adres) }))
      .filter((a) => a.baslik || a.sehir || a.adres),
  }
}

/** Temizlenmiş girdideki hatalı alanlar; boş nesne geçerli demektir. */
export function cariDogrula(ham: CariGirdi): Partial<Record<CariAlani, CariHataTuru>> {
  const g = cariTemizle(ham)
  const h: Partial<Record<CariAlani, CariHataTuru>> = {}
  if (g.unvan.length < SINIR.unvanEnAz || g.unvan.length > SINIR.unvan) h.unvan = 'unvan'
  if (!Number.isInteger(g.vadeGun) || g.vadeGun < 0 || g.vadeGun > SINIR.vade) h.vadeGun = 'vade'
  if (g.eposta && !epostaGecerli(g.eposta)) h.eposta = 'eposta'
  const uzunluk: [CariAlani, string, number][] = [
    ['kisaAd', g.kisaAd, SINIR.kisaAd], ['vergiDairesi', g.vergiDairesi, SINIR.vergiDairesi], ['vergiNo', g.vergiNo, SINIR.vergiNo],
    ['yetkili', g.yetkili, SINIR.yetkili], ['telefon', g.telefon, SINIR.telefon], ['eposta', g.eposta, SINIR.eposta],
    ['sehir', g.sehir, SINIR.sehir], ['not', g.not, SINIR.not],
  ]
  for (const [alan, deger, sinir] of uzunluk) if (deger.length > sinir && !h[alan]) h[alan] = 'uzun'
  if (g.adresler.length > ADRES_SINIRI) h.adresler = 'adresSayisi'
  else if (g.adresler.some((a) => a.baslik.length > ADRES.baslik || a.sehir.length > ADRES.sehir || a.adres.length > ADRES.adres)) h.adresler = 'uzun'
  return h
}

export const gorunenAd = (c: Pick<CariGirdi, 'kisaAd' | 'unvan'>): string => c.kisaAd || c.unvan

/** Arama metni caride geçiyor mu (ad, ünvan, vergi no, şehir, yetkili, telefon). Boş arama her cariyi bulur. */
export function cariAra(c: CariGirdi, ara: string): boolean {
  const a = sadelestir(ara)
  if (!a) return true
  return sadelestir([c.unvan, c.kisaAd, c.vergiNo, c.vergiDairesi, c.sehir, c.yetkili, c.telefon].join(' | ')).includes(a)
}

export const adaGore = <T extends Pick<CariGirdi, 'kisaAd' | 'unvan'>>(a: T, b: T): number =>
  gorunenAd(a).localeCompare(gorunenAd(b), 'tr')
