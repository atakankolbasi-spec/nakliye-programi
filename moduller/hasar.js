// Hasar dosyası: CMR'ye göre taşıyıcı sorumluluk sınırı, ihbar süreleri ve dosya adımları.
// Bilgi amaçlıdır; hukuki görüş yerine geçmez.
const GUN = 86400000
const gunBasi = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) }
const yuvarla = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const iso = (msn) => new Date(msn).toISOString().slice(0, 10)

/** CMR md. 23: kayıp ve hasarda sorumluluk, brüt kilogram başına 8,33 SDR ile sınırlıdır. */
export const SDR_KG = 8.33

/**
 * @param {{ kg: number, sdrKuru: number, malBedeli?: number, navlun?: number }} g
 *   kg: hasarlı ya da kayıp kısmın brüt ağırlığı · sdrKuru: 1 SDR'nin hesap para birimindeki değeri · malBedeli: hasarlı kısmın değeri
 */
export function cmrSorumlulukSiniri(g) {
  if (!(g.kg >= 0) || !(g.sdrKuru > 0)) throw new Error('gecersiz_kayit')
  const sinir = yuvarla(g.kg * SDR_KG * g.sdrKuru)
  const talep = g.malBedeli === undefined ? null : yuvarla(Math.min(g.malBedeli, sinir))
  return { sdr: yuvarla(g.kg * SDR_KG), sinir, talepEdilebilir: talep,
    karsilanmayan: g.malBedeli === undefined ? null : yuvarla(Math.max(0, g.malBedeli - sinir)),
    // CMR md. 23/5: gecikmede tazminat navlun bedelini aşamaz.
    gecikmeSiniri: g.navlun === undefined ? null : yuvarla(g.navlun) }
}

/**
 * CMR md. 30 ihbar süreleri: görünür hasar teslim anında; görünmeyen hasar teslimden sonra 7 gün içinde
 * (pazar günleri sayılmaz; resmî tatiller bu hesapta düşülmez); gecikme 21 gün içinde yazılı bildirilir.
 * @param {string|Date} teslim @param {'gorunur'|'gorunmeyen'|'gecikme'} tur @param {string|Date} [bugun]
 */
export function ihbarSonTarihi(teslim, tur, bugun) {
  let gun = gunBasi(teslim)
  if (tur === 'gorunmeyen') { let kalan = 7; while (kalan > 0) { gun += GUN; if (new Date(gun).getUTCDay() !== 0) kalan-- } }
  else if (tur === 'gecikme') gun += 21 * GUN
  else if (tur !== 'gorunur') throw new Error('gecersiz_tur')
  const kalanGun = bugun === undefined ? null : Math.round((gun - gunBasi(bugun)) / GUN)
  return { sonTarih: iso(gun), kalanGun, gecti: kalanGun !== null && kalanGun < 0 }
}

export const ADIMLAR = ['acildi', 'ihbar_edildi', 'sigortaya_bildirildi', 'eksper', 'sonuclandi', 'kapandi']
/** Dosya bir sonraki adıma ya da doğrudan kapanışa geçebilir; geri dönemez. */
export const adimGecerli = (eski, yeni) => {
  const a = ADIMLAR.indexOf(eski), b = ADIMLAR.indexOf(yeni)
  return a >= 0 && b > a && (b === a + 1 || yeni === 'kapandi')
}
