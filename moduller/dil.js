// Çok dilli metinler (Türkçe, İngilizce, Almanca): sefer durumu, müşteri bildirimi, belge başlıkları.
export const DILLER = ['tr', 'en', 'de']
const M = {
  durum: {
    planlandi: { tr: 'Planlandı', en: 'Planned', de: 'Geplant' },
    yuklendi: { tr: 'Yüklendi', en: 'Loaded', de: 'Verladen' },
    yolda: { tr: 'Yolda', en: 'In transit', de: 'Unterwegs' },
    sinirda: { tr: 'Sınır kapısında', en: 'At the border', de: 'An der Grenze' },
    gumrukte: { tr: 'Gümrükte', en: 'In customs', de: 'Im Zoll' },
    teslim: { tr: 'Teslim edildi', en: 'Delivered', de: 'Zugestellt' },
    iptal: { tr: 'İptal edildi', en: 'Cancelled', de: 'Storniert' },
  },
  etiket: {
    teklif: { tr: 'Fiyat Teklifi', en: 'Quotation', de: 'Angebot' },
    guzergah: { tr: 'Güzergâh', en: 'Route', de: 'Strecke' },
    navlun: { tr: 'Navlun', en: 'Freight', de: 'Fracht' },
    gecerlilik: { tr: 'Geçerlilik', en: 'Valid until', de: 'Gültig bis' },
    gonderici: { tr: 'Gönderici', en: 'Sender', de: 'Absender' },
    alici: { tr: 'Alıcı', en: 'Consignee', de: 'Empfänger' },
    tasiyici: { tr: 'Taşıyıcı', en: 'Carrier', de: 'Frachtführer' },
    yukleme: { tr: 'Yükleme yeri', en: 'Place of loading', de: 'Ladeort' },
    bosaltma: { tr: 'Teslim yeri', en: 'Place of delivery', de: 'Entladeort' },
    plaka: { tr: 'Plaka', en: 'Plate no.', de: 'Kennzeichen' },
    brutKg: { tr: 'Brüt ağırlık (kg)', en: 'Gross weight (kg)', de: 'Bruttogewicht (kg)' },
    kap: { tr: 'Kap adedi', en: 'Number of packages', de: 'Anzahl der Packstücke' },
    durum: { tr: 'Durum', en: 'Status', de: 'Status' },
    takip: { tr: 'Canlı takip', en: 'Live tracking', de: 'Sendungsverfolgung' },
    tahminiTeslim: { tr: 'Tahmini teslim', en: 'Estimated delivery', de: 'Voraussichtliche Zustellung' },
    sayin: { tr: 'Sayın', en: 'Dear', de: 'Guten Tag' },
  },
}
const dilSec = (dil) => (DILLER.includes(dil) ? dil : 'tr')

/** Sözlükten metin; bilinmeyen anahtar olduğu gibi döner, bilinmeyen dil Türkçeye düşer. */
export const metin = (grup, anahtar, dil = 'tr') => M[grup]?.[anahtar]?.[dilSec(dil)] ?? anahtar
export const durumAdi = (durum, dil) => metin('durum', durum, dil)

const tarih = (t, dil) => {
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return ''
  const g = String(d.getUTCDate()).padStart(2, '0'), a = String(d.getUTCMonth() + 1).padStart(2, '0'), y = d.getUTCFullYear()
  return dilSec(dil) === 'en' ? `${g}/${a}/${y}` : `${g}.${a}.${y}`
}

/**
 * Müşteriye durum bildirimi (WhatsApp ya da e-posta metni).
 * @param {{ dil?: string, firma: string, no: string, cikis: string, varis: string, durum: string,
 *           musteri?: string, tahminiTeslim?: string|Date, baglanti?: string }} b
 */
export function durumBildirimi(b) {
  const d = dilSec(b.dil), e = (k) => metin('etiket', k, d)
  return [
    b.musteri ? `${e('sayin')} ${b.musteri},` : null,
    `${b.firma} · ${b.no}`,
    `${b.cikis} → ${b.varis}`,
    `${e('durum')}: ${durumAdi(b.durum, d)}`,
    b.tahminiTeslim ? `${e('tahminiTeslim')}: ${tarih(b.tahminiTeslim, d)}` : null,
    b.baglanti ? `${e('takip')}: ${b.baglanti}` : null,
  ].filter(Boolean).join('\n')
}
