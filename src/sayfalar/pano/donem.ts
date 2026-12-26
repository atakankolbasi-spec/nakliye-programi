import type { Donem } from '../../alan/tipler'

export type DonemTuru = 'bugun' | 'hafta' | 'ay' | 'yil'

const gun = (iso: string) => new Date(`${iso}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)
const kaydir = (isoGun: string, n: number) => {
  const d = gun(isoGun)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}

/** Bugünü içeren dönem. Hafta Pazartesi başlar, Pazar biter. */
export function donemSec(tur: DonemTuru, bugun: string): Donem {
  const d = gun(bugun)
  const y = d.getUTCFullYear()
  const a = d.getUTCMonth()
  switch (tur) {
    case 'bugun':
      return { bas: bugun, bit: bugun }
    case 'hafta': {
      const pazartesidenBeri = (d.getUTCDay() + 6) % 7
      const bas = kaydir(bugun, -pazartesidenBeri)
      return { bas, bit: kaydir(bas, 6) }
    }
    case 'ay':
      return { bas: iso(new Date(Date.UTC(y, a, 1))), bit: iso(new Date(Date.UTC(y, a + 1, 0))) }
    case 'yil':
      return { bas: `${y}-01-01`, bit: `${y}-12-31` }
  }
}

/** Karşılaştırma için bir önceki dönem: önceki gün / hafta / takvim ayı / yıl. */
export function oncekiDonem(tur: DonemTuru, bugun: string): Donem {
  const d = donemSec(tur, bugun)
  switch (tur) {
    case 'bugun':
      return donemSec('bugun', kaydir(bugun, -1))
    case 'hafta':
      return { bas: kaydir(d.bas, -7), bit: kaydir(d.bit, -7) }
    case 'ay':
      return donemSec('ay', kaydir(d.bas, -1))
    case 'yil':
      return donemSec('yil', kaydir(d.bas, -1))
  }
}
