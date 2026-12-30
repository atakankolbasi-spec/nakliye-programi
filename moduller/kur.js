// Döviz kuru: Merkez Bankası günlük kur dosyasını (today.xml) okur ve çevirir. Dosyayı indirmek bu parçanın işi değildir.
const sayi = (s) => { const n = Number(String(s ?? '').trim()); return Number.isFinite(n) && n > 0 ? n : null }

/** @param {string} xml @returns {{ tarih: string|null, kurlar: Record<string, { alis: number, satis: number }> }} 1 birim dövizin TL karşılığı */
export function tcmbKurlari(xml) {
  const t = String(xml).match(/Tarih="(\d{2})\.(\d{2})\.(\d{4})"/)
  const kurlar = {}
  for (const m of String(xml).matchAll(/<Currency\b[^>]*\bCurrencyCode="([A-Z]{3})"[^>]*>([\s\S]*?)<\/Currency>/g)) {
    const al = (ad) => sayi(m[2].match(new RegExp(`<${ad}>([^<]*)</${ad}>`))?.[1])
    const birim = al('Unit') ?? 1, alis = al('ForexBuying'), satis = al('ForexSelling')
    if (alis && satis) kurlar[m[1]] = { alis: alis / birim, satis: satis / birim }
  }
  return { tarih: t ? `${t[3]}-${t[2]}-${t[1]}` : null, kurlar }
}

/** Tutarı bir para biriminden diğerine çevirir (TL üzerinden). tur: 'alis' ya da 'satis' (varsayılan satış). */
export function cevir(tutar, kaynak, hedef, kurlar, tur = 'satis') {
  const k = (pb) => { if (pb === 'TRY') return 1; const x = kurlar[pb]?.[tur]; if (!x) throw new Error('kur_yok'); return x }
  if (!Number.isFinite(tutar)) throw new Error('gecersiz_tutar')
  return Math.round(((tutar * k(kaynak)) / k(hedef) + Number.EPSILON) * 100) / 100
}
