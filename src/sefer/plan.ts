import type { SeferKaydi, YukKaydi } from './tipler'

/** Standart tenteli dorse: 13,60 m; 80×120 Euro paletle yan yana 3, arka arkaya 11 yer; taşıma sınırı 24 ton. */
export const DORSE = { palet: 33, yanYana: 3, ldm: 13.6, kg: 24_000, paletLdm: 0.4 }

/** Planda bir yük. */
export interface PlanYuku {
  yuk: YukKaydi
  /** Boşaltma sırası: 1 ilk iner (arka kapıda). */
  sira: number
  /** Seferdeki yük sırasına göre renk numarası (ayrıntı panelindeki renkle aynı). */
  renk: number
  /** Dorsede tuttuğu uzunluk (m). LDM yazılmadıysa paletten hesaplanır. */
  uzunluk: number
}
export interface YuklemePlani {
  /** Boşaltma sırasıyla yükler. */
  sirali: PlanYuku[]
  /** Yükleme sırasıyla (önden arkaya) yükler: boşaltma sırasının tersi. */
  ondenArkaya: PlanYuku[]
  /** 33 palet yeri, önden arkaya; boş yer null. Paletsiz yük, tuttuğu uzunluk kadar sırayı (her sıra 3 yer) kaplar. */
  yerler: (PlanYuku | null)[]
  /** yer: paletlerin ve paletsiz yüklerin kapladığı palet yeri. */
  toplam: { palet: number; yer: number; kg: number; m3: number; uzunluk: number }
  /** Kalan pay; sığmayan miktar eksi değerdir. */
  bos: { palet: number; uzunluk: number; kg: number }
  uygun: { palet: boolean; uzunluk: boolean; kg: boolean; hepsi: boolean }
}

const yuvarla = (n: number): number => Math.round(n * 100) / 100

/**
 * Boşaltma sırası. Sırası kaydedilmemiş yükler başa gelir (son eklenen ilk iner);
 * kaydedilmiş olanlar kayıtlı sırasıyla devam eder. Hiç sıra kaydedilmediyse: ilk girilen yük en önde, son iner.
 */
export function bosaltmaSirasi(yukler: YukKaydi[]): YukKaydi[] {
  const yeri = new Map(yukler.map((y, i) => [y.id, i]))
  const i = (y: YukKaydi) => yeri.get(y.id) ?? 0
  return [...yukler].sort((a, b) => {
    // Eski kayıtlarda alan hiç olmayabilir; o da sırasız sayılır.
    const sa = a.bosaltma ?? null
    const sb = b.bosaltma ?? null
    if (sa === null && sb === null) return i(b) - i(a)
    if (sa === null) return -1
    if (sb === null) return 1
    return sa - sb || i(a) - i(b)
  })
}

/** Yükün kapladığı palet yeri: paletli yükte palet sayısı; paletsiz yükte uzunluğunun tuttuğu sıralar (sıra başına 3 yer). */
const yerSayisi = (p: PlanYuku): number =>
  p.yuk.palet > 0 ? p.yuk.palet : Math.ceil(p.uzunluk / (DORSE.ldm / (DORSE.palet / DORSE.yanYana)) - 1e-9) * DORSE.yanYana

/** Seferin yüklerini dorseye yerleştirir: son inecek en öne, ilk inecek arka kapıya. */
export function yuklemePlani(s: Pick<SeferKaydi, 'yukler'>): YuklemePlani {
  const sirali: PlanYuku[] = bosaltmaSirasi(s.yukler).map((yuk, n) => ({
    yuk, sira: n + 1, renk: s.yukler.findIndex((y) => y.id === yuk.id), uzunluk: yuvarla(yuk.ldm > 0 ? yuk.ldm : yuk.palet * DORSE.paletLdm),
  }))
  const ondenArkaya = [...sirali].reverse()
  const yerler: (PlanYuku | null)[] = []
  let yer = 0
  for (const p of ondenArkaya) {
    const adet = yerSayisi(p)
    yer += adet
    for (let k = 0; k < adet && yerler.length < DORSE.palet; k++) yerler.push(p)
  }
  while (yerler.length < DORSE.palet) yerler.push(null)
  const topla = (f: (p: PlanYuku) => number) => yuvarla(sirali.reduce((t, p) => t + f(p), 0))
  const toplam = { palet: topla((p) => p.yuk.palet), yer, kg: topla((p) => p.yuk.kg), m3: topla((p) => p.yuk.m3), uzunluk: topla((p) => p.uzunluk) }
  const bos = { palet: DORSE.palet - toplam.yer, uzunluk: yuvarla(DORSE.ldm - toplam.uzunluk), kg: yuvarla(DORSE.kg - toplam.kg) }
  const uygun = { palet: bos.palet >= 0, uzunluk: bos.uzunluk >= 0, kg: bos.kg >= 0, hepsi: false }
  uygun.hepsi = uygun.palet && uygun.uzunluk && uygun.kg
  return { sirali, ondenArkaya, yerler, toplam, bos, uygun }
}

/** Bir yükü boşaltma sırasında bir basamak öne (-1) ya da sona (+1) alır; yeni kimlik sırasını verir. Uçta ise sıra değişmez. */
export function siraDegistir(idler: string[], id: string, yon: -1 | 1): string[] {
  const i = idler.indexOf(id)
  const j = i + yon
  if (i < 0 || j < 0 || j >= idler.length) return idler
  const yeni = [...idler]
  ;[yeni[i], yeni[j]] = [yeni[j], yeni[i]]
  return yeni
}
