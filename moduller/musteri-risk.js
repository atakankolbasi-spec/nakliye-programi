// Müşteri risk uyarısı: açık bakiye, vadesi geçen alacak ve limit. Yeni sipariş açılırken gösterilir.
const GUN = 86400000
const gunBasi = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) }
const yuvarla = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/**
 * Tutarlar hesap para birimindedir (kur ile çevrilmiş). Tahsilatlar önce en eski vadeli siparişe sayılır.
 * @param {{ id: string, tutar: number, vade?: string|Date|null, iptal?: boolean }[]} siparisler
 * @param {{ tutar: number }[]} tahsilatlar
 * @param {string|Date} bugun
 * @param {{ limit?: number, yeniTutar?: number, uyariGun?: number }} [ayar] limit: müşteriye tanınan açık bakiye sınırı
 */
export function musteriRiski(siparisler, tahsilatlar, bugun, ayar = {}) {
  const b0 = gunBasi(bugun)
  const uyariGun = ayar.uyariGun ?? 30
  let odenen = yuvarla(tahsilatlar.reduce((t, x) => t + (x.tutar > 0 ? x.tutar : 0), 0))
  const acik = siparisler.filter((s) => !s.iptal && s.tutar > 0)
    .map((s) => ({ ...s, vadeGun: s.vade ? gunBasi(s.vade) : null }))
    .sort((a, b) => (a.vadeGun ?? Infinity) - (b.vadeGun ?? Infinity))
    .map((s) => {
      const kapanan = Math.min(odenen, s.tutar)
      odenen = yuvarla(odenen - kapanan)
      return { id: s.id, kalan: yuvarla(s.tutar - kapanan), gecikme: s.vadeGun === null ? 0 : Math.round((b0 - s.vadeGun) / GUN) }
    }).filter((s) => s.kalan > 0)
  const bakiye = yuvarla(acik.reduce((t, s) => t + s.kalan, 0))
  const geciken = acik.filter((s) => s.gecikme > 0)
  const vadesiGecen = yuvarla(geciken.reduce((t, s) => t + s.kalan, 0))
  const enUzunGecikme = geciken.reduce((m, s) => Math.max(m, s.gecikme), 0)
  const yeniBakiye = yuvarla(bakiye + (ayar.yeniTutar ?? 0))
  const limitAsimi = ayar.limit !== undefined && ayar.limit !== null ? yuvarla(Math.max(0, yeniBakiye - ayar.limit)) : 0
  const nedenler = []
  if (enUzunGecikme > uyariGun) nedenler.push('uzun_gecikme')
  else if (vadesiGecen > 0) nedenler.push('vadesi_gecen')
  if (limitAsimi > 0) nedenler.push('limit_asimi')
  const duzey = enUzunGecikme > uyariGun || limitAsimi > 0 ? 'yuksek' : vadesiGecen > 0 ? 'orta' : 'yok'
  return { bakiye, vadesiGecen, enUzunGecikme, fazlaOdeme: odenen, yeniBakiye, limitAsimi, duzey, nedenler, gecikenler: geciken }
}
