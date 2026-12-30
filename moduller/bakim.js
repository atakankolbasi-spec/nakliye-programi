// Bakım ve lastik takibi: kilometreye ya da tarihe göre hatırlatma, lastik ömrü, araç başına bakım gideri.
const GUN = 86400000
const gunBasi = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) }
export const YAKIN = { km: 2000, gun: 15, lastikYuzde: 15, disMm: 3, yasalDisMm: 1.6 }
const SIRA = { gecti: 0, yakin: 1, tamam: 2, bilinmiyor: 3 }

/**
 * @param {{ id: string, arac: string, ad: string, kmAralik?: number, gunAralik?: number, sonKm?: number, sonTarih?: string|Date }[]} planlar
 *   Örnek: yağ bakımı her 40.000 km ya da 365 gün; hangisi önce dolarsa.
 * @param {Record<string, number>} aracKm aracın güncel kilometresi @param {string|Date} bugun
 */
export function bakimDurumlari(planlar, aracKm, bugun) {
  const b0 = gunBasi(bugun)
  return planlar.map((p) => {
    const km = aracKm[p.arac]
    const kalanKm = p.kmAralik > 0 && p.sonKm >= 0 && km >= 0 ? p.sonKm + p.kmAralik - km : null
    const kalanGun = p.gunAralik > 0 && p.sonTarih ? Math.round((gunBasi(p.sonTarih) + p.gunAralik * GUN - b0) / GUN) : null
    const durum = kalanKm === null && kalanGun === null ? 'bilinmiyor'
      : (kalanKm !== null && kalanKm < 0) || (kalanGun !== null && kalanGun < 0) ? 'gecti'
      : (kalanKm !== null && kalanKm <= YAKIN.km) || (kalanGun !== null && kalanGun <= YAKIN.gun) ? 'yakin' : 'tamam'
    return { id: p.id, arac: p.arac, ad: p.ad, kalanKm, kalanGun, durum }
  }).sort((a, b) => SIRA[a.durum] - SIRA[b.durum] || (a.kalanGun ?? Infinity) - (b.kalanGun ?? Infinity) || (a.kalanKm ?? Infinity) - (b.kalanKm ?? Infinity))
}

/**
 * @param {{ id: string, arac: string, konum: string, takilmaKm: number, omurKm: number, disMm?: number }[]} lastikler
 *   omurKm: lastikten beklenen toplam kilometre · disMm: son ölçülen diş derinliği
 */
export function lastikDurumlari(lastikler, aracKm) {
  return lastikler.map((l) => {
    const km = aracKm[l.arac]
    const yapilan = km >= 0 ? Math.max(0, km - l.takilmaKm) : null
    const kalanKm = yapilan === null ? null : l.omurKm - yapilan
    const kalanYuzde = yapilan === null || !(l.omurKm > 0) ? null : Math.round(Math.max(0, kalanKm / l.omurKm) * 100)
    const dis = l.disMm
    const durum = (dis !== undefined && dis < YAKIN.yasalDisMm) || (kalanKm !== null && kalanKm < 0) ? 'gecti'
      : (dis !== undefined && dis < YAKIN.disMm) || (kalanYuzde !== null && kalanYuzde <= YAKIN.lastikYuzde) ? 'yakin'
      : kalanKm === null && dis === undefined ? 'bilinmiyor' : 'tamam'
    return { id: l.id, arac: l.arac, konum: l.konum, yapilanKm: yapilan, kalanKm, kalanYuzde, disMm: dis ?? null,
      yasalSinirAltinda: dis !== undefined && dis < YAKIN.yasalDisMm, durum }
  }).sort((a, b) => SIRA[a.durum] - SIRA[b.durum] || (a.kalanKm ?? Infinity) - (b.kalanKm ?? Infinity))
}

/** Araç başına bakım gideri ve kilometre başı bakım maliyeti. @param {{ arac: string, tutar: number }[]} giderler */
export function bakimGideri(giderler, donemKm = {}) {
  const g = new Map()
  for (const x of giderler) g.set(x.arac, (g.get(x.arac) ?? 0) + x.tutar)
  return [...g].map(([arac, tutar]) => ({ arac, tutar: Math.round(tutar * 100) / 100,
    kmBasi: donemKm[arac] > 0 ? Math.round((tutar / donemKm[arac]) * 100) / 100 : null })).sort((a, b) => b.tutar - a.tutar)
}
