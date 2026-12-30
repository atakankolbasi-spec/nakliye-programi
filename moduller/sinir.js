// Sınır kapısı bekleme kayıtları ve dönüş yükü eşleştirme.
const GUN = 86400000
const sade = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim()
const ms = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return d.getTime() }

/**
 * @param {{ kapi: string, yon?: 'cikis'|'giris', giris: string|Date, cikis: string|Date }[]} kayitlar kapıya varış ve kapıdan ayrılış
 * @param {{ sonGun?: number, bugun?: string|Date }} [ayar] yalnız son şu kadar günün kayıtları (varsayılan hepsi)
 * @returns {{ kapi: string, yon: string, adet: number, ortalamaDk: number, medyanDk: number, enUzunDk: number }[]} en uzun bekleyen en üstte
 */
export function kapiBeklemeleri(kayitlar, ayar = {}) {
  const sinir = ayar.sonGun && ayar.bugun ? ms(ayar.bugun) - ayar.sonGun * GUN : -Infinity
  const g = new Map()
  for (const k of kayitlar) {
    const dk = Math.round((ms(k.cikis) - ms(k.giris)) / 60000)
    if (dk < 0) throw new Error('gecersiz_kayit')
    if (ms(k.giris) < sinir) continue
    const a = `${sade(k.kapi)}|${k.yon ?? ''}`
    if (!g.has(a)) g.set(a, { kapi: String(k.kapi).trim(), yon: k.yon ?? '', sureler: [] })
    g.get(a).sureler.push(dk)
  }
  return [...g.values()].map((x) => {
    const s = x.sureler.sort((a, b) => a - b), n = s.length
    return { kapi: x.kapi, yon: x.yon, adet: n, ortalamaDk: Math.round(s.reduce((t, v) => t + v, 0) / n),
      medyanDk: n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2), enUzunDk: s[n - 1] }
  }).sort((a, b) => b.medyanDk - a.medyanDk || a.kapi.localeCompare(b.kapi, 'tr'))
}

/** Sürüş planına konacak bekleme: o kapının medyanı (az kayıtta tek uzun bekleme ortalamayı bozmasın diye). Kayıt yoksa null. */
export function beklenenBekleme(beklemeler, kapi, yon = '') {
  const b = beklemeler.find((x) => sade(x.kapi) === sade(kapi) && (yon === '' || x.yon === yon))
  return b ? b.medyanDk : null
}

/**
 * Dönüş yükü: yurt dışında boşalacak araçlara, aynı ülkeden çıkacak bekleyen siparişleri önerir.
 * @param {{ arac: string, ulke: string, sehir?: string, bosalma: string|Date, ldm?: number }[]} araclar ldm: boş yer (varsayılan 13,6)
 * @param {{ id: string, cikisUlke: string, cikisSehir?: string, tarih: string|Date, ldm?: number, tutar?: number }[]} siparisler
 * @param {{ gunFarki?: number }} [ayar] araç boşaldıktan sonra en çok kaç gün beklenir (varsayılan 3)
 */
export function donusYukleri(araclar, siparisler, ayar = {}) {
  const fark = ayar.gunFarki ?? 3
  return araclar.map((a) => {
    const bos = Math.floor(ms(a.bosalma) / GUN)
    const adaylar = siparisler.filter((s) => sade(s.cikisUlke) === sade(a.ulke) && (s.ldm ?? 0) <= (a.ldm ?? 13.6))
      .map((s) => ({ id: s.id, beklemeGun: Math.floor(ms(s.tarih) / GUN) - bos, ayniSehir: !!a.sehir && sade(s.cikisSehir) === sade(a.sehir), ldm: s.ldm ?? 0, tutar: s.tutar ?? 0 }))
      .filter((s) => s.beklemeGun >= 0 && s.beklemeGun <= fark)
      .sort((x, y) => Number(y.ayniSehir) - Number(x.ayniSehir) || x.beklemeGun - y.beklemeGun || y.tutar - x.tutar)
    return { arac: a.arac, ulke: a.ulke, sehir: a.sehir ?? '', adaylar, yukYok: adaylar.length === 0 }
  })
}
