import { yuklemeTarihi } from '../alan/hesap'
import type { Sefer } from '../alan/tipler'

export interface AtamaOzeti {
  /** Atandığı açık sefer (planlandı, yüklendi ya da yolda); yoksa müsaittir. */
  acik?: { no: string; guzergah: string }
  /** Bu ay çıktığı sefer sayısı. */
  aySefer: number
}
export interface FiloOzeti {
  arac: Map<string, AtamaOzeti>
  surucu: Map<string, AtamaOzeti>
  /** Öz mal araçla yürüyen açık sefer sayısı. */
  acikSefer: number
}

/** Açık sefer: araç ve sürücü atanmış, henüz teslim edilmemiş. */
const ACIK = new Set<Sefer['durum']>(['planlandi', 'yuklendi', 'yolda'])
const guzergah = (s: Sefer): string => {
  const ilk = s.yukler[0]
  const son = s.yukler[s.yukler.length - 1]
  return ilk && son ? `${ilk.yuklemeYeri} → ${son.teslimYeri}` : ''
}

/**
 * Seferlerden araç ve sürücü başına: atandığı açık sefer ve bu ayki sefer adedi.
 * Yalnızca öz mal araçla yapılan seferler sayılır; planlanan ve iptal seferler aylık adede girmez.
 * Birden çok açık seferi olanın yola çıkmış seferi (en son yüklenen) görünür; yoksa en yakın planlanan.
 */
export function filoOzeti(seferler: Sefer[], bugun: string): FiloOzeti {
  const ay = bugun.slice(0, 7)
  const arac = new Map<string, AtamaOzeti>()
  const surucu = new Map<string, AtamaOzeti>()
  let acikSefer = 0
  const al = (m: Map<string, AtamaOzeti>, id: string): AtamaOzeti => {
    let o = m.get(id)
    if (!o) m.set(id, (o = { aySefer: 0 }))
    return o
  }
  for (const s of [...seferler].sort((a, b) => yuklemeTarihi(a).localeCompare(yuklemeTarihi(b)))) {
    if (s.arac.kaynak !== 'ozmal') continue
    const hedefler = [al(arac, s.arac.cekiciId), ...(s.arac.dorseId ? [al(arac, s.arac.dorseId)] : []), al(surucu, s.arac.surucuId)]
    const acik = ACIK.has(s.durum)
    if (acik) acikSefer += 1
    const buAy = yuklemeTarihi(s).startsWith(ay) && s.durum !== 'planlandi' && s.durum !== 'iptal'
    const yolda = s.durum !== 'planlandi'
    for (const o of hedefler) {
      if (acik && (yolda || !o.acik)) o.acik = { no: s.no, guzergah: guzergah(s) }
      if (buAy) o.aySefer += 1
    }
  }
  return { arac, surucu, acikSefer }
}
