// Çek, senet, alacak ve borçların vade takvimi; haftalık nakit akışı tahmini.
const GUN = 86400000
const gunBasi = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) }
const yuvarla = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)

/**
 * @param {{ id: string, tur: string, yon: 'giris'|'cikis', tutar: number, vade: string|Date, kisi?: string, kapandi?: boolean }[]} kalemler
 *   tur: cek, senet, alacak, borc, maas, kredi, vergi… (serbest) · kapandi: tahsil edildi ya da ödendi
 * @param {{ bugun: string|Date, bakiye?: number, hafta?: number }} g bakiye: bugünkü kasa + banka toplamı
 * @returns {{ haftalar: { baslangic: string, bitis: string, giris: number, cikis: number, net: number, bakiye: number, kalemler: string[] }[],
 *             geciken: { giris: number, cikis: number, kalemler: string[] }, enDusuk: { bakiye: number, hafta: number }, acikHafta: number|null }}
 *   acikHafta: bakiyenin ilk kez eksiye düştüğü hafta (1'den başlar); düşmüyorsa null. Vadesi geçmiş kalemler tahmine katılmaz, ayrı gösterilir.
 */
export function nakitAkisi(kalemler, g) {
  const b0 = gunBasi(g.bugun)
  const n = g.hafta ?? 8
  const haftalar = Array.from({ length: n }, (_, i) => ({ baslangic: iso(b0 + i * 7 * GUN), bitis: iso(b0 + (i * 7 + 6) * GUN), giris: 0, cikis: 0, net: 0, bakiye: 0, kalemler: [] }))
  const geciken = { giris: 0, cikis: 0, kalemler: [] }
  for (const k of kalemler) {
    if (k.kapandi) continue
    if (!(k.tutar > 0) || !['giris', 'cikis'].includes(k.yon)) throw new Error('gecersiz_kayit')
    const fark = Math.round((gunBasi(k.vade) - b0) / GUN)
    const hedef = fark < 0 ? geciken : haftalar[Math.floor(fark / 7)]
    if (!hedef) continue
    hedef[k.yon] = yuvarla(hedef[k.yon] + k.tutar); hedef.kalemler.push(k.id)
  }
  let bakiye = g.bakiye ?? 0
  let enDusuk = { bakiye, hafta: 0 }, acikHafta = null
  haftalar.forEach((h, i) => {
    h.net = yuvarla(h.giris - h.cikis); bakiye = yuvarla(bakiye + h.net); h.bakiye = bakiye
    if (bakiye < enDusuk.bakiye) enDusuk = { bakiye, hafta: i + 1 }
    if (bakiye < 0 && acikHafta === null) acikHafta = i + 1
  })
  return { haftalar, geciken, enDusuk, acikHafta }
}

/** Çek ve senet vade takvimi: en yakın vade en üstte. */
export function vadeTakvimi(kalemler, bugun) {
  const b0 = gunBasi(bugun)
  return kalemler.filter((k) => !k.kapandi).map((k) => {
    const kalanGun = Math.round((gunBasi(k.vade) - b0) / GUN)
    return { id: k.id, tur: k.tur, yon: k.yon, tutar: k.tutar, kisi: k.kisi ?? '', vade: iso(gunBasi(k.vade)), kalanGun,
      durum: kalanGun < 0 ? 'gecti' : kalanGun <= 3 ? 'kritik' : kalanGun <= 14 ? 'yakin' : 'ileride' }
  }).sort((a, b) => a.kalanGun - b.kalanGun || b.tutar - a.tutar)
}
