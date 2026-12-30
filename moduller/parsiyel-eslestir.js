// Parsiyel eşleştirme önerisi: bekleyen siparişlerden aynı yöne gidenleri tek sefere toplamayı önerir.
// Öneridir; son kararı planlayan verir.
export const DORSE = { ldm: 13.6, palet: 33, kg: 24000 }
const sade = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim()
const GUN = 86400000
const gun = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return Math.floor(d.getTime() / GUN) }
const yuvarla = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const uzunluk = (s) => (s.ldm > 0 ? s.ldm : (s.palet ?? 0) * 0.4)

/**
 * @param {{ id: string, cikis: string, varis: string, varisBolge?: string, tarih: string|Date,
 *           ldm?: number, palet?: number, kg?: number, tutar?: number }[]} siparisler bekleyen siparişler
 *   varisBolge: ülke ya da bölge; verilirse aynı bölgeye gidenler birlikte düşünülür, yoksa aynı şehir aranır
 * @param {{ gunFarki?: number, dorse?: typeof DORSE }} [ayar] gunFarki: yükleme tarihleri arasındaki en çok gün (varsayılan 2)
 * @returns {{ siparisler: string[], cikis: string, hedef: string, ldm: number, palet: number, kg: number, tutar: number,
 *             dolulukYuzde: number, duraklar: number }[]} en dolu öneri en üstte; tek siparişlik öneri verilmez
 */
export function parsiyelOnerileri(siparisler, ayar = {}) {
  const d = ayar.dorse ?? DORSE
  const fark = ayar.gunFarki ?? 2
  const gruplar = new Map()
  for (const s of siparisler) {
    const u = uzunluk(s)
    // Tek başına dorseye sığmayan ya da ölçüsü girilmemiş sipariş öneriye girmez.
    if (!(u > 0) || u > d.ldm || (s.palet ?? 0) > d.palet || (s.kg ?? 0) > d.kg) continue
    const hedef = sade(s.varisBolge) || sade(s.varis)
    const k = `${sade(s.cikis)}|${hedef}`
    if (!gruplar.has(k)) gruplar.set(k, [])
    gruplar.get(k).push({ ...s, u, g: gun(s.tarih) })
  }
  const oneriler = []
  for (const grup of gruplar.values()) {
    grup.sort((a, b) => a.g - b.g || b.u - a.u)
    const kalan = [...grup]
    while (kalan.length) {
      const ilk = kalan.shift()
      const sefer = [ilk]
      let ldm = ilk.u, palet = ilk.palet ?? 0, kg = ilk.kg ?? 0
      // Aynı tarih aralığındaki en büyük yükten başlayarak sığanları ekle.
      const adaylar = kalan.filter((s) => s.g - ilk.g <= fark).sort((a, b) => b.u - a.u)
      for (const s of adaylar) {
        if (ldm + s.u > d.ldm + 1e-9 || palet + (s.palet ?? 0) > d.palet || kg + (s.kg ?? 0) > d.kg) continue
        sefer.push(s); ldm += s.u; palet += s.palet ?? 0; kg += s.kg ?? 0
        kalan.splice(kalan.indexOf(s), 1)
      }
      if (sefer.length < 2) continue
      oneriler.push({
        siparisler: sefer.map((s) => s.id), cikis: ilk.cikis, hedef: ilk.varisBolge || ilk.varis,
        ldm: yuvarla(ldm), palet, kg: yuvarla(kg), tutar: yuvarla(sefer.reduce((t, s) => t + (s.tutar ?? 0), 0)),
        dolulukYuzde: Math.round(Math.max(ldm / d.ldm, kg / d.kg) * 100),
        duraklar: new Set(sefer.map((s) => sade(s.varis))).size,
      })
    }
  }
  return oneriler.sort((a, b) => b.dolulukYuzde - a.dolulukYuzde || b.tutar - a.tutar)
}
