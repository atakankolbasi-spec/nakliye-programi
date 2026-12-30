// WhatsApp ile gönderim: hazır metinli bağlantı üretir. Mesajı kullanıcı kendi WhatsApp'ından gönderir;
// program kimsenin adına mesaj atmaz, ücretli servis gerekmez.

/** Telefonu uluslararası biçime çevirir (yalnız rakam). Türkiye numarası 0 ya da 5 ile başlayabilir. Geçersizse null. */
export function telefonDuzelt(telefon, ulkeKodu = '90') {
  let t = String(telefon ?? '').replace(/[^\d+]/g, '')
  if (t.startsWith('+')) t = t.slice(1)
  else if (t.startsWith('00')) t = t.slice(2)
  else if (t.startsWith('0')) t = ulkeKodu + t.slice(1)
  else if (t.length === 10 && ulkeKodu === '90' && t.startsWith('5')) t = ulkeKodu + t
  if (!/^\d{10,15}$/.test(t)) return null
  if (t.startsWith('90') && !/^90[2-5]\d{9}$/.test(t)) return null
  return t
}

/** @returns {string|null} wa.me bağlantısı; telefon geçersizse null */
export function whatsappBaglantisi(telefon, metin) {
  const t = telefonDuzelt(telefon)
  return t ? `https://wa.me/${t}?text=${encodeURIComponent(String(metin).trim())}` : null
}

const para = (n, pb) => `${new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${pb}`
const tarih = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}` }
const satirlar = (...s) => s.filter((x) => x !== null && x !== undefined && x !== '').join('\n')

/** @param {{ firma: string, no: string, musteri?: string, cikis: string, varis: string, tutar: number, paraBirimi: string, gecerlilik?: string|Date, not?: string }} t */
export const teklifMetni = (t) => satirlar(
  t.musteri ? `Sayın ${t.musteri},` : null,
  `${t.firma} fiyat teklifi (${t.no})`,
  `Güzergâh: ${t.cikis} → ${t.varis}`,
  `Navlun: ${para(t.tutar, t.paraBirimi)}`,
  t.gecerlilik ? `Geçerlilik: ${tarih(t.gecerlilik)}` : null,
  t.not)

/** @param {{ firma: string, musteri?: string, bakiye: number, vadesiGecen: number, paraBirimi: string, tarih: string|Date }} e */
export const ekstreMetni = (e) => satirlar(
  e.musteri ? `Sayın ${e.musteri},` : null,
  `${e.firma} cari hesap özeti (${tarih(e.tarih)})`,
  `Açık bakiye: ${para(e.bakiye, e.paraBirimi)}`,
  e.vadesiGecen > 0 ? `Vadesi geçen: ${para(e.vadesiGecen, e.paraBirimi)}` : 'Vadesi geçen borcunuz bulunmuyor.')

/** @param {{ firma: string, no: string, cikis: string, varis: string, durum: string, baglanti: string }} s */
export const takipMetni = (s) => satirlar(
  `${s.firma} · ${s.no}`, `${s.cikis} → ${s.varis}`, `Durum: ${s.durum}`, `Canlı takip: ${s.baglanti}`)
