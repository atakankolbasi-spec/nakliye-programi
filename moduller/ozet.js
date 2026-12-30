// Sabah özeti ve gösterge panosu.
const GUN = 86400000
const gunBasi = (t) => { const d = new Date(t); if (Number.isNaN(d.getTime())) throw new Error('gecersiz_tarih'); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) }
const yuvarla = (n, h = 2) => Math.round((n + Number.EPSILON) * 10 ** h) / 10 ** h

/**
 * Bugün neye bakmalı: çıkacak seferler, geciken teslimler, bugünkü teslimler, vadesi gelen alacaklar, acil belgeler.
 * @param {{ bugun: string|Date,
 *   seferler?: { id: string, no?: string, durum: string, cikisTarihi?: string|Date, teslimTarihi?: string|Date }[],
 *   alacaklar?: { id: string, musteri: string, kalan: number, vade?: string|Date }[],
 *   belgeler?: { durum: string }[], bakimlar?: { durum: string }[] }} g
 *   belgeler: belgeDurumlari çıktısı · bakimlar: bakimDurumlari ve lastikDurumlari çıktıları
 */
export function sabahOzeti(g) {
  const b0 = gunBasi(g.bugun)
  const acik = (g.seferler ?? []).filter((s) => !['teslim', 'iptal'].includes(s.durum))
  const gun = (t) => (t ? gunBasi(t) : null)
  const bugunCikan = acik.filter((s) => s.durum === 'planlandi' && gun(s.cikisTarihi) === b0)
  const cikisiGeciken = acik.filter((s) => s.durum === 'planlandi' && gun(s.cikisTarihi) !== null && gun(s.cikisTarihi) < b0)
  const bugunTeslim = acik.filter((s) => gun(s.teslimTarihi) === b0)
  const teslimiGeciken = acik.filter((s) => gun(s.teslimTarihi) !== null && gun(s.teslimTarihi) < b0)
    .map((s) => ({ ...s, gecikmeGun: Math.round((b0 - gun(s.teslimTarihi)) / GUN) })).sort((a, b) => b.gecikmeGun - a.gecikmeGun)
  const al = (g.alacaklar ?? []).filter((a) => a.kalan > 0 && a.vade)
  const vadesiBugun = al.filter((a) => gunBasi(a.vade) === b0)
  const vadesiGecen = al.filter((a) => gunBasi(a.vade) < b0)
  const say = (l, d) => (l ?? []).filter((x) => x.durum === d).length
  const topla = (l) => yuvarla(l.reduce((t, a) => t + a.kalan, 0))
  const ozet = {
    yolda: acik.filter((s) => s.durum === 'yolda' || s.durum === 'yuklendi').length,
    bugunCikan: bugunCikan.length, cikisiGeciken: cikisiGeciken.length, bugunTeslim: bugunTeslim.length, teslimiGeciken: teslimiGeciken.length,
    vadesiBugunTutar: topla(vadesiBugun), vadesiGecenTutar: topla(vadesiGecen), vadesiGecenAdet: vadesiGecen.length,
    belgeGecti: say(g.belgeler, 'gecti'), belgeKritik: say(g.belgeler, 'kritik'),
    bakimGecti: say(g.bakimlar, 'gecti'), bakimYakin: say(g.bakimlar, 'yakin'),
  }
  // Öncelik sırasıyla kısa uyarı listesi; ekranda en üstte gösterilir.
  const uyarilar = [
    ['teslimiGeciken', ozet.teslimiGeciken], ['belgeGecti', ozet.belgeGecti], ['bakimGecti', ozet.bakimGecti], ['cikisiGeciken', ozet.cikisiGeciken],
    ['vadesiGecen', ozet.vadesiGecenAdet], ['belgeKritik', ozet.belgeKritik], ['bakimYakin', ozet.bakimYakin],
  ].filter(([, n]) => n > 0).map(([tur, adet]) => ({ tur, adet }))
  return { ozet, uyarilar, bugunCikan, cikisiGeciken, bugunTeslim, teslimiGeciken, vadesiBugun, vadesiGecen }
}

/**
 * Dönem göstergeleri. @param {{
 *   seferler: { gelir: number, maliyet: number, km?: number, bosKm?: number, ldm?: number, planlananTeslim?: string|Date, gercekTeslim?: string|Date }[],
 *   tahsilatlar?: { faturaTarihi: string|Date, odemeTarihi: string|Date, tutar: number }[], dorseLdm?: number, hedefCiro?: number }} g
 */
export function gostergeler(g) {
  const s = g.seferler
  const ciro = yuvarla(s.reduce((t, x) => t + x.gelir, 0)), maliyet = yuvarla(s.reduce((t, x) => t + x.maliyet, 0))
  const km = s.reduce((t, x) => t + (x.km ?? 0), 0), bosKm = s.reduce((t, x) => t + (x.bosKm ?? 0), 0)
  const dolu = s.filter((x) => x.ldm > 0)
  const olculen = s.filter((x) => x.planlananTeslim && x.gercekTeslim)
  const zamaninda = olculen.filter((x) => gunBasi(x.gercekTeslim) <= gunBasi(x.planlananTeslim)).length
  const th = g.tahsilatlar ?? []
  const thTutar = th.reduce((t, x) => t + x.tutar, 0)
  return {
    sefer: s.length, ciro, maliyet, kar: yuvarla(ciro - maliyet), marjYuzde: ciro > 0 ? yuvarla(((ciro - maliyet) / ciro) * 100, 1) : 0,
    kmBasiGelir: km + bosKm > 0 ? yuvarla(ciro / (km + bosKm)) : 0,
    bosKmYuzde: km + bosKm > 0 ? yuvarla((bosKm / (km + bosKm)) * 100, 1) : 0,
    dolulukYuzde: dolu.length ? yuvarla((dolu.reduce((t, x) => t + Math.min(1, x.ldm / (g.dorseLdm ?? 13.6)), 0) / dolu.length) * 100, 1) : null,
    zamanindaTeslimYuzde: olculen.length ? yuvarla((zamaninda / olculen.length) * 100, 1) : null,
    // Tutara göre ağırlıklı ortalama tahsilat süresi (gün).
    tahsilatGun: thTutar > 0 ? yuvarla(th.reduce((t, x) => t + ((gunBasi(x.odemeTarihi) - gunBasi(x.faturaTarihi)) / GUN) * x.tutar, 0) / thTutar, 1) : null,
    hedefYuzde: g.hedefCiro > 0 ? yuvarla((ciro / g.hedefCiro) * 100, 1) : null,
  }
}
