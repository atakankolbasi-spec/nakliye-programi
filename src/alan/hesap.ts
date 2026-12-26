import type { Donem, ParaBirimi, Sefer } from './tipler'

const topla = (sayilar: number[]): number => sayilar.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0)

/** Seferin satış navlunu: yük navlunlarının toplamı (seferin para biriminde). */
export function seferSatis(s: Sefer): number {
  return topla(s.yukler.map((y) => y.navlun))
}

/** Alış navlunu (tedarikçi aracında) + masraflar. */
export function seferGider(s: Sefer): number {
  const alis = s.arac.kaynak === 'tedarikci' ? s.arac.alisNavlunu : 0
  return topla([alis, ...s.masraflar.map((m) => m.tutar)])
}

export function seferKar(s: Sefer): number {
  return seferSatis(s) - seferGider(s)
}

/** En erken yükün yükleme tarihi; yük yoksa boş metin. */
export function yuklemeTarihi(s: Sefer): string {
  return s.yukler.map((y) => y.yuklemeTarihi).sort()[0] ?? ''
}

/** Tutarın TL karşılığı. Kur geçersizse (0, eksi, sayı değil) null. */
export function tlKarsiligi(tutar: number, s: Sefer): number | null {
  if (!Number.isFinite(s.kur) || s.kur <= 0) return null
  return tutar * s.kur
}

export function donemde(s: Sefer, d: Donem): boolean {
  const t = yuklemeTarihi(s)
  return t !== '' && t >= d.bas && t <= d.bit
}

/** Pano toplamlarına giren seferler: dönemde, planlandı/iptal değil, kuru geçerli. */
export function panoyaGirer(s: Sefer, d: Donem): boolean {
  return donemde(s, d) && s.durum !== 'planlandi' && s.durum !== 'iptal' && tlKarsiligi(0, s) !== null
}

export interface PanoOzeti {
  gelir: number
  gider: number
  kar: number
  karOrani: number | null
  km: number
  kmBasinaGelir: number | null
  seferSayisi: number
}

/** Dönem özeti, TL. */
export function panoOzeti(seferler: Sefer[], d: Donem): PanoOzeti {
  const giren = seferler.filter((s) => panoyaGirer(s, d))
  const gelir = topla(giren.map((s) => seferSatis(s) * s.kur))
  const gider = topla(giren.map((s) => seferGider(s) * s.kur))
  const kmli = giren.filter((s) => s.km !== undefined && Number.isFinite(s.km) && s.km > 0)
  const km = topla(kmli.map((s) => s.km!))
  const kmliGelir = topla(kmli.map((s) => seferSatis(s) * s.kur))
  return {
    gelir,
    gider,
    kar: gelir - gider,
    karOrani: gelir > 0 ? (gelir - gider) / gelir : null,
    km,
    kmBasinaGelir: km > 0 ? kmliGelir / km : null,
    seferSayisi: giren.length,
  }
}

const simge: Record<ParaBirimi, string> = { TRY: '₺', EUR: '€', USD: '$' }

/** '₺ 18.400', '€ 1.150', '₺ 38,40'. Kuruş yalnız tam sayı değilse yazılır. */
export function paraYaz(tutar: number, pb: ParaBirimi): string {
  const t = Number.isFinite(tutar) ? tutar : 0
  const mutlak = Math.abs(t)
  const kurus = Math.round(mutlak * 100) % 100 !== 0
  const metin = mutlak.toLocaleString('tr-TR', {
    minimumFractionDigits: kurus ? 2 : 0,
    maximumFractionDigits: kurus ? 2 : 0,
  })
  return `${t < 0 && Math.round(mutlak * 100) > 0 ? '−' : ''}${simge[pb]} ${metin}`
}
