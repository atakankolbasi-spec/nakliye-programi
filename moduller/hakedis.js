// Sürücü hakedişi: sefer primi, kilometre primi, harcırah, ek ödemeler; avans ve kesintiler düşülür.
const yuvarla = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const arti = (v, ad) => { const n = Number(v ?? 0); if (!Number.isFinite(n) || n < 0) throw new Error('gecersiz_' + ad); return n }

/**
 * @param {{ seferler: { id: string, gun?: number, km?: number, prim?: number, yurtDisiGun?: number }[],
 *           ayar?: { seferPrimi?: number, kmBasiPrim?: number, gunlukHarcirah?: number, yurtDisiHarcirah?: number, sabitUcret?: number },
 *           ekler?: { ad: string, tutar: number }[], avanslar?: { ad?: string, tutar: number }[], kesintiler?: { ad: string, tutar: number }[] }} g
 *   sefer.prim: o sefere özel prim (verilirse genel sefer primi yerine geçer)
 *   yurtDisiGun: gun içindeki yurt dışı günleri; bunlara yurtDisiHarcirah, kalanına gunlukHarcirah uygulanır
 */
export function surucuHakedisi(g) {
  const a = g.ayar ?? {}
  const kalemler = g.seferler.map((s) => {
    const gun = arti(s.gun, 'gun'), disGun = Math.min(gun, arti(s.yurtDisiGun, 'gun'))
    const prim = s.prim !== undefined ? arti(s.prim, 'prim') : arti(a.seferPrimi, 'prim')
    const kmPrimi = yuvarla(arti(s.km, 'km') * arti(a.kmBasiPrim, 'prim'))
    const harcirah = yuvarla((gun - disGun) * arti(a.gunlukHarcirah, 'harcirah') + disGun * arti(a.yurtDisiHarcirah ?? a.gunlukHarcirah, 'harcirah'))
    return { id: s.id, prim, kmPrimi, harcirah, toplam: yuvarla(prim + kmPrimi + harcirah) }
  })
  const topla = (l) => yuvarla((l ?? []).reduce((t, x) => t + arti(x.tutar, 'tutar'), 0))
  const sabit = arti(a.sabitUcret, 'ucret')
  const seferToplam = yuvarla(kalemler.reduce((t, k) => t + k.toplam, 0))
  const ekler = topla(g.ekler), avans = topla(g.avanslar), kesinti = topla(g.kesintiler)
  const brut = yuvarla(sabit + seferToplam + ekler)
  const net = yuvarla(brut - avans - kesinti)
  return { kalemler, sefer: g.seferler.length, gun: g.seferler.reduce((t, s) => t + (s.gun ?? 0), 0), km: g.seferler.reduce((t, s) => t + (s.km ?? 0), 0),
    sabit, seferToplam, ekler, brut, avans, kesinti, net, borclu: net < 0 }
}
