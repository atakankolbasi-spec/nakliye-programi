// Sefer maliyeti ve teklif fiyatı hesabı. Bütün tutarlar tek para biriminde (hesap para birimi) verilir;
// farklı para birimindeki kalemler kur ile çevrilir.
const sayi = (v, ad) => { const n = Number(v ?? 0); if (!Number.isFinite(n) || n < 0) throw new Error('gecersiz_' + ad); return n }
const yuvarla = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/**
 * @param {{ km: number, bosDonusKm?: number, tuketim: number, yakitFiyati: number,
 *           gun?: number, harcirahGunluk?: number, aracGunluk?: number,
 *           kalemler?: { ad: string, tutar: number, kur?: number }[] }} g
 *   tuketim: litre / 100 km · aracGunluk: aracın günlük sabit gideri (kredi, sigorta, amortisman payı)
 */
export function seferMaliyeti(g) {
  const km = sayi(g.km, 'km'), bos = sayi(g.bosDonusKm, 'km'), gun = sayi(g.gun, 'gun')
  const toplamKm = km + bos
  const yakit = yuvarla((toplamKm * sayi(g.tuketim, 'tuketim')) / 100 * sayi(g.yakitFiyati, 'yakit'))
  const harcirah = yuvarla(gun * sayi(g.harcirahGunluk, 'harcirah'))
  const arac = yuvarla(gun * sayi(g.aracGunluk, 'arac'))
  const kalemler = (g.kalemler ?? []).map((k) => {
    const kur = k.kur === undefined ? 1 : Number(k.kur)
    if (!(kur > 0)) throw new Error('gecersiz_kur')
    return { ad: String(k.ad), tutar: yuvarla(sayi(k.tutar, 'kalem') * kur) }
  })
  const diger = yuvarla(kalemler.reduce((t, k) => t + k.tutar, 0))
  const toplam = yuvarla(yakit + harcirah + arac + diger)
  return {
    toplamKm, yakit, harcirah, arac, diger, kalemler, toplam,
    kmBasi: toplamKm > 0 ? yuvarla(toplam / toplamKm) : 0,
    yukluKmBasi: km > 0 ? yuvarla(toplam / km) : 0,
  }
}

/**
 * Hedef kâr oranına göre önerilen fiyat. Oran satış fiyatı üzerindendir (marj): %20 marj, fiyatın %20'si kâr demektir.
 * @param {number} maliyet @param {number} hedefMarjYuzde 0–90
 */
export function onerilenFiyat(maliyet, hedefMarjYuzde) {
  const m = sayi(maliyet, 'maliyet'), y = Number(hedefMarjYuzde)
  if (!(y >= 0 && y <= 90)) throw new Error('gecersiz_marj')
  const fiyat = yuvarla(m / (1 - y / 100))
  return { fiyat, kar: yuvarla(fiyat - m), marjYuzde: y }
}

/** Verilen fiyatın kârı ve marjı; zarar ise eksi çıkar. */
export function fiyatDegerlendir(maliyet, fiyat) {
  const m = sayi(maliyet, 'maliyet'), f = sayi(fiyat, 'fiyat')
  const kar = yuvarla(f - m)
  return { kar, marjYuzde: f > 0 ? yuvarla((kar / f) * 100) : 0, zarar: kar < 0, basabas: m }
}

/**
 * Parsiyel yükte maliyet payı: yük, dorsede tuttuğu yer oranında maliyet alır (LDM; yoksa palet; o da yoksa kg).
 * @param {number} maliyet @param {{ id: string, ldm?: number, palet?: number, kg?: number }[]} yukler
 */
export function maliyetPaylari(maliyet, yukler) {
  const m = sayi(maliyet, 'maliyet')
  const olcu = ['ldm', 'palet', 'kg'].find((o) => yukler.length > 0 && yukler.every((y) => Number(y[o]) > 0))
  const agirlik = yukler.map((y) => (olcu ? Number(y[olcu]) : 1))
  const toplam = agirlik.reduce((t, a) => t + a, 0)
  let dagitilan = 0
  return yukler.map((y, i) => {
    // Son yüke kalan yazılır ki kuruş farkı kaybolmasın.
    const pay = i === yukler.length - 1 ? yuvarla(m - dagitilan) : yuvarla((m * agirlik[i]) / toplam)
    dagitilan = yuvarla(dagitilan + pay)
    return { id: y.id, pay, oranYuzde: yuvarla((agirlik[i] / toplam) * 100), olcu: olcu ?? 'esit' }
  })
}
