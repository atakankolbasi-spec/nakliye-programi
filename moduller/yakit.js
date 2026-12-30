// Yakıt takibi: depo doldurma kayıtlarından araç başına tüketim (litre / 100 km) ve anormal tüketim uyarısı.
// Yöntem: iki "tam depo" arasındaki bütün litreler, o iki dolum arasındaki kilometreye bölünür.
const yuvarla = (n, h = 2) => Math.round((n + Number.EPSILON) * 10 ** h) / 10 ** h

/**
 * @param {{ arac: string, tarih: string|Date, km: number, litre: number, tutar?: number, tamDepo?: boolean }[]} alimlar
 *   km: araç kilometre sayacı · tamDepo verilmezse tam sayılır
 * @param {{ uyariYuzde?: number, beklenen?: Record<string, number> }} [ayar]
 *   uyariYuzde: ortalamanın yüzde kaç üstü uyarı (varsayılan 15) · beklenen: araç → beklenen litre/100 km
 */
export function yakitOzeti(alimlar, ayar = {}) {
  const esik = 1 + (ayar.uyariYuzde ?? 15) / 100
  const g = new Map()
  for (const a of alimlar) {
    if (!(a.litre > 0) || !(a.km >= 0)) throw new Error('gecersiz_kayit')
    if (!g.has(a.arac)) g.set(a.arac, [])
    g.get(a.arac).push({ ...a, t: new Date(a.tarih).getTime() })
  }
  const sonuc = []
  for (const [arac, liste] of g) {
    liste.sort((a, b) => a.km - b.km || a.t - b.t)
    const araliklar = []
    const hatalar = []
    let basKm = null, litre = 0, tutar = 0
    liste.forEach((a, i) => {
      if (i > 0 && a.t < liste[i - 1].t) hatalar.push({ tarih: a.tarih, neden: 'km_sirasi' })
      if (basKm !== null) { litre += a.litre; tutar += a.tutar ?? 0 }
      if (a.tamDepo === false) return
      if (basKm !== null && a.km > basKm) {
        const km = a.km - basKm
        araliklar.push({ bitis: a.tarih, km, litre: yuvarla(litre), tuketim: yuvarla((litre / km) * 100, 1), tutar: yuvarla(tutar) })
      }
      basKm = a.km; litre = 0; tutar = 0
    })
    const topKm = araliklar.reduce((t, x) => t + x.km, 0)
    const topLitre = araliklar.reduce((t, x) => t + x.litre, 0)
    const topTutar = araliklar.reduce((t, x) => t + x.tutar, 0)
    const ortalama = topKm > 0 ? yuvarla((topLitre / topKm) * 100, 1) : null
    const son = araliklar.length ? araliklar[araliklar.length - 1].tuketim : null
    // Karşılaştırma: beklenen değer verilmişse o; yoksa son dolum hariç önceki ortalama (en az 2 aralık gerekir).
    const onceki = araliklar.slice(0, -1)
    const oncekiOrt = onceki.length >= 2 ? (onceki.reduce((t, x) => t + x.litre, 0) / onceki.reduce((t, x) => t + x.km, 0)) * 100 : null
    const kiyas = ayar.beklenen?.[arac] ?? oncekiOrt
    const fazlaYuzde = son !== null && kiyas ? yuvarla(((son - kiyas) / kiyas) * 100, 1) : null
    sonuc.push({ arac, dolum: liste.length, km: topKm, litre: yuvarla(topLitre), ortalama, son,
      kmBasiMaliyet: topKm > 0 && topTutar > 0 ? yuvarla(topTutar / topKm) : null,
      fazlaYuzde, uyari: son !== null && !!kiyas && son > kiyas * esik, araliklar, hatalar })
  }
  return sonuc.sort((a, b) => Number(b.uyari) - Number(a.uyari) || (b.fazlaYuzde ?? -Infinity) - (a.fazlaYuzde ?? -Infinity) || a.arac.localeCompare(b.arac, 'tr'))
}
