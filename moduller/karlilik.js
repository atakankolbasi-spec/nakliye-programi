// Sefer kârlılığı karnesi: sefer, araç, sürücü, hat ve müşteri bazında kâr/zarar. Taşıyıcı karnesi.
// Tutarlar hesap para birimindedir (kur ile çevrilmiş).
import { maliyetPaylari } from './teklif-hesabi.js'
const yuvarla = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const oran = (a, b) => (b > 0 ? yuvarla((a / b) * 100) : 0)

/**
 * @typedef {{ id: string, arac?: string, surucu?: string, hat?: string, km?: number, bosKm?: number, maliyet: number,
 *             yukler: { musteri: string, tutar: number, ldm?: number, palet?: number, kg?: number }[] }} Sefer
 * @param {Sefer} s
 */
export function seferKari(s) {
  const gelir = yuvarla(s.yukler.reduce((t, y) => t + (y.tutar ?? 0), 0))
  const kar = yuvarla(gelir - s.maliyet)
  const km = (s.km ?? 0) + (s.bosKm ?? 0)
  return { id: s.id, gelir, maliyet: yuvarla(s.maliyet), kar, marjYuzde: oran(kar, gelir), zarar: kar < 0,
    km, kmBasiKar: km > 0 ? yuvarla(kar / km) : 0, bosKmYuzde: oran(s.bosKm ?? 0, km) }
}

/**
 * @param {Sefer[]} seferler @param {'arac'|'surucu'|'hat'|'musteri'} anahtar
 * Müşteri karnesinde seferin maliyeti yüklere dorsede tuttukları yere göre paylaştırılır.
 * @returns {{ ad: string, sefer: number, gelir: number, maliyet: number, kar: number, marjYuzde: number, km: number,
 *             kmBasiKar: number, zararliSefer: number }[]} en kârlı en üstte
 */
export function karne(seferler, anahtar) {
  const g = new Map()
  const ekle = (ad, gelir, maliyet, km, seferId) => {
    const x = g.get(ad) ?? { ad, seferler: new Set(), gelir: 0, maliyet: 0, km: 0, zararli: new Set() }
    x.seferler.add(seferId); x.gelir += gelir; x.maliyet += maliyet; x.km += km
    if (gelir - maliyet < 0) x.zararli.add(seferId)
    g.set(ad, x)
  }
  for (const s of seferler) {
    const k = seferKari(s)
    if (anahtar !== 'musteri') { ekle(s[anahtar] || '—', k.gelir, k.maliyet, k.km, s.id); continue }
    const paylar = maliyetPaylari(s.maliyet, s.yukler.map((y, i) => ({ ...y, id: String(i) })))
    s.yukler.forEach((y, i) => ekle(y.musteri || '—', y.tutar ?? 0, paylar[i].pay, 0, s.id))
  }
  return [...g.values()].map((x) => {
    const kar = yuvarla(x.gelir - x.maliyet)
    return { ad: x.ad, sefer: x.seferler.size, gelir: yuvarla(x.gelir), maliyet: yuvarla(x.maliyet), kar, marjYuzde: oran(kar, x.gelir),
      km: x.km, kmBasiKar: x.km > 0 ? yuvarla(kar / x.km) : 0, zararliSefer: x.zararli.size }
  }).sort((a, b) => b.kar - a.kar || a.ad.localeCompare(b.ad, 'tr'))
}

/**
 * Taşıyıcı (kiralık araç) karnesi. Puan 100 üzerinden: zamanında teslim %70, hasarsızlık %30.
 * @param {{ tasiyici: string, planlananTeslim?: string|Date, gercekTeslim?: string|Date, hasar?: boolean, maliyet?: number, km?: number }[]} isler
 */
export function tasiyiciKarnesi(isler) {
  const g = new Map()
  for (const i of isler) {
    const x = g.get(i.tasiyici) ?? { ad: i.tasiyici, is: 0, olculen: 0, zamaninda: 0, hasar: 0, maliyet: 0, km: 0 }
    x.is++; if (i.hasar) x.hasar++
    if (i.planlananTeslim && i.gercekTeslim) {
      x.olculen++
      if (new Date(i.gercekTeslim).getTime() <= new Date(i.planlananTeslim).getTime() + 86399999) x.zamaninda++
    }
    if (i.km > 0 && i.maliyet > 0) { x.maliyet += i.maliyet; x.km += i.km }
    g.set(i.tasiyici, x)
  }
  return [...g.values()].map((x) => {
    const zamanindaYuzde = x.olculen ? oran(x.zamaninda, x.olculen) : null
    const hasarYuzde = oran(x.hasar, x.is)
    return { ad: x.ad, is: x.is, zamanindaYuzde, hasarYuzde, kmBasiMaliyet: x.km > 0 ? yuvarla(x.maliyet / x.km) : null,
      puan: Math.round((zamanindaYuzde ?? 100) * 0.7 + (100 - hasarYuzde) * 0.3) }
  }).sort((a, b) => b.puan - a.puan || b.is - a.is)
}
