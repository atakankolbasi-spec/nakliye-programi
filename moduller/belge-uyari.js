// Belge süresi uyarıları ve geçiş belgesi (dozvola) stoku.
const GUN = 86400000
const gunBasi = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) }

/** Uyarı sınırları (gün). */
export const SINIR = { kritik: 7, yakin: 30 }

/**
 * @param {{ id: string, sahip: string, tur: string, bitis?: string|Date|null }[]} belgeler
 *   sahip: plaka ya da sürücü adı · tur: muayene, sigorta, ehliyet, SRC, psikoteknik, pasaport, vize, ADR…
 * @param {string|Date} bugun
 * @returns {{ id: string, sahip: string, tur: string, bitis: string|null, kalanGun: number|null,
 *             durum: 'gecti'|'kritik'|'yakin'|'tamam'|'tarihsiz' }[]} en acil olan en üstte
 */
export function belgeDurumlari(belgeler, bugun) {
  const b0 = gunBasi(bugun)
  const sira = { gecti: 0, kritik: 1, yakin: 2, tarihsiz: 3, tamam: 4 }
  return belgeler.map((b) => {
    if (b.bitis === undefined || b.bitis === null || b.bitis === '') return { id: b.id, sahip: b.sahip, tur: b.tur, bitis: null, kalanGun: null, durum: 'tarihsiz' }
    const kalanGun = Math.round((gunBasi(b.bitis) - b0) / GUN)
    const durum = kalanGun < 0 ? 'gecti' : kalanGun <= SINIR.kritik ? 'kritik' : kalanGun <= SINIR.yakin ? 'yakin' : 'tamam'
    return { id: b.id, sahip: b.sahip, tur: b.tur, bitis: new Date(gunBasi(b.bitis)).toISOString().slice(0, 10), kalanGun, durum }
  }).sort((a, b) => sira[a.durum] - sira[b.durum] || (a.kalanGun ?? 0) - (b.kalanGun ?? 0) || a.sahip.localeCompare(b.sahip, 'tr'))
}

/** Özet sayılar: kaç belge geçmiş, kaçı 7 gün, kaçı 30 gün içinde. */
export function belgeOzeti(durumlar) {
  const say = (d) => durumlar.filter((x) => x.durum === d).length
  return { gecti: say('gecti'), kritik: say('kritik'), yakin: say('yakin'), tarihsiz: say('tarihsiz'), tamam: say('tamam') }
}

/**
 * Sefere çıkabilir mi: seferin bitiş gününe kadar süresi dolan belge varsa engel sayılır.
 * @param {ReturnType<typeof belgeDurumlari>} durumlar aracın ve sürücünün belgeleri
 * @param {number} seferGun seferin süreceği gün sayısı
 */
export function seferEngelleri(durumlar, seferGun) {
  return durumlar.filter((d) => d.kalanGun !== null && d.kalanGun < seferGun)
    .map((d) => ({ ...d, neden: d.kalanGun < 0 ? 'suresi_gecmis' : 'seferde_dolacak' }))
}

/**
 * Geçiş belgesi stoku: ülke ve türe göre eldeki, kullanılan ve kalan adet.
 * @param {{ id: string, ulke: string, tur: string, adet: number, sonGecerlilik?: string|Date|null }[]} alimlar
 * @param {{ ulke: string, tur: string, adet?: number }[]} kullanimlar sefere yazılan belgeler
 * @param {string|Date} bugun @param {number} [azSiniri] bu adedin altı "az kaldı"
 */
export function gecisBelgesiStoku(alimlar, kullanimlar, bugun, azSiniri = 3) {
  const b0 = gunBasi(bugun)
  const anahtar = (x) => `${String(x.ulke).trim().toLocaleUpperCase('tr')}|${String(x.tur).trim().toLocaleUpperCase('tr')}`
  const stok = new Map()
  for (const a of alimlar) {
    if (!(a.adet > 0)) throw new Error('gecersiz_adet')
    const gecerli = a.sonGecerlilik === undefined || a.sonGecerlilik === null || a.sonGecerlilik === '' || gunBasi(a.sonGecerlilik) >= b0
    const s = stok.get(anahtar(a)) ?? { ulke: String(a.ulke).trim(), tur: String(a.tur).trim(), alinan: 0, suresiGecen: 0, kullanilan: 0 }
    if (gecerli) s.alinan += a.adet; else s.suresiGecen += a.adet
    stok.set(anahtar(a), s)
  }
  for (const k of kullanimlar) {
    const s = stok.get(anahtar(k)) ?? { ulke: String(k.ulke).trim(), tur: String(k.tur).trim(), alinan: 0, suresiGecen: 0, kullanilan: 0 }
    s.kullanilan += k.adet ?? 1
    stok.set(anahtar(k), s)
  }
  return [...stok.values()].map((s) => {
    const kalan = s.alinan - s.kullanilan
    return { ...s, kalan, durum: kalan < 0 ? 'eksik' : kalan === 0 ? 'bitti' : kalan < azSiniri ? 'az' : 'yeterli' }
  }).sort((a, b) => a.kalan - b.kalan || a.ulke.localeCompare(b.ulke, 'tr'))
}
