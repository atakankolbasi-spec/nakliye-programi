import { tlKarsiligi, yuklemeTarihi } from '../alan/hesap'
import type { Sefer } from '../alan/tipler'

export interface CariOzeti {
  /** Cari kimliği → bu yılki sefer adedi ve TL ciro (müşteri navlunları). */
  cari: Map<string, { sefer: number; ciro: number }>
  yilCiro: number
  /** Bu ay en az bir seferde yer alan cari sayısı. */
  buAyCari: number
  buAySefer: number
}

/** Seferlerden cari başına yıllık adet ve ciro. Planlanan ve iptal seferler ile kuru geçersiz olanlar sayılmaz. */
export function cariOzeti(seferler: Sefer[], bugun: string): CariOzeti {
  const yil = bugun.slice(0, 4)
  const ay = bugun.slice(0, 7)
  const cari = new Map<string, { sefer: number; ciro: number }>()
  const buAy = new Set<string>()
  let buAySefer = 0
  let yilCiro = 0
  for (const s of seferler) {
    const t = yuklemeTarihi(s)
    if (!t.startsWith(yil) || s.durum === 'planlandi' || s.durum === 'iptal' || tlKarsiligi(0, s) === null) continue
    const ilgili = new Set(s.yukler.map((y) => y.musteriId))
    if (s.arac.kaynak === 'tedarikci') ilgili.add(s.arac.tedarikciId)
    for (const id of ilgili) {
      const o = cari.get(id) ?? { sefer: 0, ciro: 0 }
      o.sefer += 1
      cari.set(id, o)
    }
    for (const y of s.yukler) {
      const tl = Number.isFinite(y.navlun) ? (tlKarsiligi(y.navlun, s) ?? 0) : 0
      cari.get(y.musteriId)!.ciro += tl
      yilCiro += tl
    }
    if (t.startsWith(ay)) {
      buAySefer += 1
      for (const id of ilgili) buAy.add(id)
    }
  }
  return { cari, yilCiro, buAyCari: buAy.size, buAySefer }
}
