// Sürüş ve dinlenme süresi planı (AETR / AB 561/2006 kurallarının sadeleştirilmiş hali).
// Tahmindir: takograf kaydının ve sürücünün o haftaki geçmişinin yerini tutmaz.
//
// Uygulanan kurallar:
//  · En çok 4 saat 30 dakika kesintisiz sürüş; ardından 45 dakika mola.
//  · Günlük sürüş 9 saat; haftada en çok iki kez 10 saat.
//  · Günlük dinlenme 11 saat; iki haftalık dinlenme arasında en çok üç kez 9 saat.
//  · Günlük dinlenme, çalışma gününün başından sonraki 24 saat içinde bitmelidir; bu yüzden bekleme
//    dahil çalışma günü 13 saati (kısa dinlenmede 15 saati) geçemez.
//  · Çift sürücüde mola verilmez (sürücüler değişir); araç 30 saatlik dilimde en çok 20 saat
//    yol alır, ardından 9 saat dinlenilir.
export const KURAL = { kesintisiz: 270, mola: 45, gunluk: 540, uzunGunluk: 600, uzunHak: 2, dinlenme: 660, kisaDinlenme: 540, kisaHak: 3, ciftGunluk: 1200 }

const dk = (ms) => Math.round(ms / 60000)

/**
 * @param {{ surusDakika: number, cikis: Date|string|number, uzunGunHakki?: number, kisaDinlenmeHakki?: number,
 *           ciftSurucu?: boolean, beklemeler?: { sonraDakika: number, dakika: number, ad?: string }[] }} g
 *   surusDakika: toplam net sürüş süresi · beklemeler: yükleme, gümrük gibi duraklar (şu kadar sürüşten sonra, şu kadar süre)
 * @returns {{ adimlar: { tur: 'surus'|'mola'|'dinlenme'|'bekleme', baslangic: Date, bitis: Date, dakika: number, ad?: string }[],
 *             varis: Date, toplamDakika: number, surusDakika: number, molaDakika: number, dinlenmeDakika: number,
 *             beklemeDakika: number, gun: number, uzunGun: number, kisaDinlenme: number }}
 */
export function surusPlani(g) {
  const surus = Math.round(g.surusDakika)
  const cikis = new Date(g.cikis)
  if (!Number.isFinite(surus) || surus < 0 || surus > 60 * 24 * 30) throw new Error('gecersiz_sure')
  if (Number.isNaN(cikis.getTime())) throw new Error('gecersiz_tarih')
  const cift = g.ciftSurucu === true
  let uzunHak = cift ? 0 : Math.min(KURAL.uzunHak, Math.max(0, g.uzunGunHakki ?? KURAL.uzunHak))
  let kisaHak = Math.min(KURAL.kisaHak, Math.max(0, g.kisaDinlenmeHakki ?? KURAL.kisaHak))
  const beklemeler = [...(g.beklemeler ?? [])]
    .filter((b) => b.dakika > 0 && b.sonraDakika >= 0 && b.sonraDakika <= surus)
    .sort((a, b) => a.sonraDakika - b.sonraDakika)

  const adimlar = []
  let an = cikis.getTime()
  const ekle = (tur, dakika, ad) => {
    if (dakika <= 0) return
    const son = adimlar[adimlar.length - 1]
    if (son && son.tur === tur && tur === 'surus') { son.bitis = new Date(an + dakika * 60000); son.dakika += dakika }
    else adimlar.push({ tur, baslangic: new Date(an), bitis: new Date(an + dakika * 60000), dakika, ...(ad ? { ad } : {}) })
    an += dakika * 60000
  }

  let kalan = surus, yapilan = 0, kesintisiz = 0, bugun = 0, uzunGun = 0, kisaDinlenme = 0
  let gunBasi = an
  // Çalışma gününün en uzun süresi: 24 saat (çift sürücüde 30) eksi yapılacak dinlenme.
  const gunSuresi = () => (cift ? 1800 - KURAL.kisaDinlenme : 1440 - (kisaHak > 0 ? KURAL.kisaDinlenme : KURAL.dinlenme))
  const dinlen = () => {
    const kisa = cift || kisaHak > 0
    if (!cift && kisa) { kisaHak--; kisaDinlenme++ }
    ekle('dinlenme', kisa ? KURAL.kisaDinlenme : KURAL.dinlenme)
    bugun = 0; kesintisiz = 0; bugunUzun = false; gunSiniri = cift ? KURAL.ciftGunluk : KURAL.gunluk; gunBasi = an
  }
  let gunSiniri = cift ? KURAL.ciftGunluk : KURAL.gunluk
  let bugunUzun = false
  while (kalan > 0 || beklemeler.length) {
    // Sıradaki bekleme şu an mı?
    if (beklemeler.length && beklemeler[0].sonraDakika <= yapilan) {
      const b = beklemeler.shift()
      ekle('bekleme', Math.round(b.dakika), b.ad)
      // 45 dakika ve üstü bekleme mola sayılır; 9 saat ve üstü günlük dinlenme sayılır.
      if (b.dakika >= KURAL.mola) kesintisiz = 0
      if (b.dakika >= KURAL.kisaDinlenme) { bugun = 0; bugunUzun = false; gunSiniri = cift ? KURAL.ciftGunluk : KURAL.gunluk; gunBasi = an }
      continue
    }
    if (kalan <= 0) break
    // Günlük sınır doldu: mümkünse günü 10 saate uzat, değilse dinlen.
    const gunKalan = gunSuresi() - dk(an - gunBasi)
    if (gunKalan <= 0) { dinlen(); continue }
    if (bugun >= gunSiniri) {
      if (!cift && !bugunUzun && uzunHak > 0) { uzunHak--; uzunGun++; bugunUzun = true; gunSiniri = KURAL.uzunGunluk }
      else { dinlen(); continue }
    }
    if (!cift && kesintisiz >= KURAL.kesintisiz) {
      // Mola çalışma gününe sığmıyorsa doğrudan dinlenilir.
      if (gunKalan <= KURAL.mola) { dinlen(); continue }
      ekle('mola', KURAL.mola); kesintisiz = 0; continue
    }
    const sonrakiBekleme = beklemeler.length ? beklemeler[0].sonraDakika - yapilan : Infinity
    const parca = Math.min(kalan, gunSiniri - bugun, cift ? Infinity : KURAL.kesintisiz - kesintisiz, sonrakiBekleme, gunKalan)
    ekle('surus', parca)
    kalan -= parca; yapilan += parca; bugun += parca; kesintisiz += parca
  }

  const topla = (tur) => adimlar.filter((a) => a.tur === tur).reduce((t, a) => t + a.dakika, 0)
  const varis = new Date(an)
  return {
    adimlar, varis, toplamDakika: dk(an - cikis.getTime()), surusDakika: topla('surus'), molaDakika: topla('mola'),
    dinlenmeDakika: topla('dinlenme'), beklemeDakika: topla('bekleme'),
    gun: 1 + adimlar.filter((a) => a.tur === 'dinlenme' || (a.tur === 'bekleme' && a.dakika >= KURAL.kisaDinlenme)).length,
    uzunGun, kisaDinlenme,
  }
}

/** Kilometre ve ortalama hızdan net sürüş dakikası. */
export const surusDakikasi = (km, ortalamaHiz = 70) => {
  if (!(km >= 0) || !(ortalamaHiz > 0)) throw new Error('gecersiz_sure')
  return Math.round((km / ortalamaHiz) * 60)
}
