import { describe, expect, it } from 'vitest'
import { donemSec, oncekiDonem } from './donem'

describe('dönem seçimi', () => {
  it('bugün, hafta, ay, yıl', () => {
    expect(donemSec('bugun', '2026-12-26')).toEqual({ bas: '2026-12-26', bit: '2026-12-26' })
    expect(donemSec('hafta', '2026-12-26')).toEqual({ bas: '2026-12-21', bit: '2026-12-27' })
    expect(donemSec('ay', '2026-12-26')).toEqual({ bas: '2026-12-01', bit: '2026-12-31' })
    expect(donemSec('yil', '2026-12-26')).toEqual({ bas: '2026-01-01', bit: '2026-12-31' })
  })
  it('hafta: Pazartesi ve Pazar kendi haftasında kalır, yıl sınırını aşar', () => {
    expect(donemSec('hafta', '2026-12-21')).toEqual({ bas: '2026-12-21', bit: '2026-12-27' })
    expect(donemSec('hafta', '2026-12-27')).toEqual({ bas: '2026-12-21', bit: '2026-12-27' })
    expect(donemSec('hafta', '2027-01-01')).toEqual({ bas: '2026-12-28', bit: '2027-01-03' })
  })
  it('ay: şubat ve artık yıl', () => {
    expect(donemSec('ay', '2026-02-10').bit).toBe('2026-02-28')
    expect(donemSec('ay', '2028-02-10').bit).toBe('2028-02-29')
  })
  it('önceki dönem', () => {
    expect(oncekiDonem('ay', '2026-03-31')).toEqual({ bas: '2026-02-01', bit: '2026-02-28' })
    expect(oncekiDonem('ay', '2026-01-15')).toEqual({ bas: '2025-12-01', bit: '2025-12-31' })
    expect(oncekiDonem('yil', '2026-12-26')).toEqual({ bas: '2025-01-01', bit: '2025-12-31' })
    expect(oncekiDonem('hafta', '2026-12-26')).toEqual({ bas: '2026-12-14', bit: '2026-12-20' })
    expect(oncekiDonem('bugun', '2026-01-01')).toEqual({ bas: '2025-12-31', bit: '2025-12-31' })
  })
})
